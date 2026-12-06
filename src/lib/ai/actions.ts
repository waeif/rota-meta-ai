"use server";

import { requireMember } from "@/lib/auth/session";
import { can } from "@/lib/auth/roles";
import { getNewsItem } from "@/lib/news/items";
import { CAPTION_LIMIT, parseHashtags } from "@/lib/posts/types";
import { aiErrorMessage, AiError, generateJson, generateText } from "./provider";
import { getClubSettings } from "@/lib/settings/club-settings";
import { clubVoice, fenced } from "./prompts";

const HOURLY_LIMIT = 30;
const usage = new Map<string, number[]>();

export type AiDraft = {
  title: string;
  caption: string;
  hashtags: string[];
  slideHeading: string;
  slideDetail: string;
};

export type AiDraftResult = { draft?: AiDraft; error?: string };
export type AiCaptionResult = { caption?: string; error?: string };

/** Ücretsiz kotayı korumak için kişi başı saatlik istek sınırı. */
function takeQuota(userId: string) {
  const now = Date.now();
  const recent = (usage.get(userId) ?? []).filter((time) => now - time < 60 * 60 * 1000);
  if (recent.length >= HOURLY_LIMIT) {
    throw new AiError(`Saatte en fazla ${HOURLY_LIMIT} yapay zekâ isteği yapılabilir. Biraz sonra tekrar dene.`);
  }
  recent.push(now);
  usage.set(userId, recent);
}

/** Oturum yoksa `requireMember` yönlendirir; bu yüzden try/catch dışında çağrılır. */
async function creatorId() {
  const member = await requireMember();
  return can(member.role, "content.create") ? member.id : null;
}

function clean(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  const text = value.replace(/\r\n/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim();
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

function cleanLine(value: unknown, max: number) {
  return clean(value, max).replace(/\s+/g, " ");
}

/** Haberden veya kullanıcının notlarından gönderi taslağı hazırlar. */
export async function generatePostDraft(input: { newsId?: string; notes?: string }): Promise<AiDraftResult> {
  const userId = await creatorId();
  if (!userId) return { error: "Yapay zekâ ile içerik hazırlama yetkin yok." };
  try {
    const news = input.newsId ? await getNewsItem(String(input.newsId)) : null;
    if (input.newsId && !news) return { error: "Haber bulunamadı veya silinmiş." };
    const notes = clean(input.notes, 1500);
    if (!news && notes.length < 10) {
      return { error: "Yapay zekânın hazırlaması için gönderi başlığına veya açıklamaya birkaç cümle konu yaz." };
    }
    takeQuota(userId);

    const material = news
      ? fenced("haber", `Başlık: ${news.title}\nKaynak: ${news.source}\nÖzet: ${news.summary}`) +
        (notes ? `\n\nEditörün notu:\n${fenced("not", notes)}` : "")
      : fenced("konu", notes);

    const result = await generateJson({
      system: clubVoice((await getClubSettings()).aiVoice),
      prompt: `Aşağıdaki ${news ? "haberden" : "konudan"} kulübün Instagram hesabı için bir gönderi hazırla.

${material}

Yalnızca şu JSON nesnesiyle yanıt ver:
{
  "title": "Ekip içi takip için kısa gönderi adı (en fazla 80 karakter)",
  "slideHeading": "Görselde büyük yazacak çarpıcı başlık (en fazla 60 karakter)",
  "slideDetail": "Görselde başlığın altına gelecek tek cümle (en fazla 120 karakter)",
  "caption": "Instagram açıklaması: 2-4 kısa paragraf, öğrenciye ne kazandırdığını anlat, sonda kısa bir soru veya çağrı olsun. Hashtag yazma. En fazla 1200 karakter.",
  "hashtags": ["#kariyer", "... en fazla 8 Türkçe veya İngilizce etiket"]
}`,
    });

    const rawTags = Array.isArray(result.hashtags) ? result.hashtags.filter((tag) => typeof tag === "string") : [];
    const draft: AiDraft = {
      title: cleanLine(result.title, 120) || cleanLine(news?.title, 120),
      slideHeading: cleanLine(result.slideHeading, 90),
      slideDetail: cleanLine(result.slideDetail, 180),
      caption: clean(result.caption, 1600),
      hashtags: parseHashtags(rawTags.join(" ")).slice(0, 10),
    };
    if (!draft.caption || !draft.slideHeading) throw new AiError("Yapay zekâ eksik bir taslak döndü. Tekrar dene.");
    return { draft };
  } catch (error) {
    return { error: aiErrorMessage(error) };
  }
}

/** Mevcut açıklamayı kulübün üslubuna göre düzeltir ve akıcılaştırır. */
export async function improveCaption(input: { caption: string; title?: string }): Promise<AiCaptionResult> {
  const userId = await creatorId();
  if (!userId) return { error: "Yapay zekâ ile içerik hazırlama yetkin yok." };
  const caption = clean(input.caption, CAPTION_LIMIT);
  if (caption.length < 15) return { error: "Geliştirmek için önce açıklamaya en az bir cümle yaz." };
  try {
    takeQuota(userId);
    const title = cleanLine(input.title, 200);

    const text = await generateText({
      system: clubVoice((await getClubSettings()).aiVoice),
      temperature: 0.5,
      prompt: `Aşağıdaki Instagram açıklamasını kulübün üslubuna göre düzelt ve akıcılaştır.
- Anlamı ve bilgileri koru, yeni bilgi ekleme.
- Yazım ve noktalama hatalarını düzelt.
- "Görsel:" ile başlayan atıf satırlarını AYNEN, değiştirmeden sona koy.
- Hashtag ekleme. En fazla 1800 karakter.
- Yalnızca yeni açıklama metnini yaz.
${title ? `\nGönderi adı: ${fenced("baslik", title)}\n` : ""}
${fenced("aciklama", caption)}`,
    });

    const improved = clean(text.replace(/^```\w*\s*|```\s*$/g, ""), CAPTION_LIMIT);
    if (!improved) throw new AiError("Yapay zekâ boş yanıt döndü. Tekrar dene.");
    return { caption: improved };
  } catch (error) {
    return { error: aiErrorMessage(error) };
  }
}
