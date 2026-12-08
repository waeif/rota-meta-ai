"use server";

import { requireMember } from "@/lib/auth/session";
import { can } from "@/lib/auth/roles";
import { getNewsContent, getNewsItem } from "@/lib/news/items";
import { CAPTION_LIMIT, parseHashtags } from "@/lib/posts/types";
import { aiErrorMessage, AiError, AiFormatError, generateJson, generateText } from "./provider";
import { getClubSettings } from "@/lib/settings/club-settings";
import {
  carouselPrompt,
  learningLevels,
  learningPrompt,
  type LearningLevel,
  carouselRetryPrompt,
  validateCarouselPlan,
  type CarouselPlan,
  type CarouselSource,
} from "./carousel";
import { clubVoice, fenced } from "./prompts";

const HOURLY_LIMIT = 30;
/** Ücretsiz katmanın dakikalık token sınırına sığmak için istemdeki tam metin ve yanıt payı sınırlı tutulur. */
const PROMPT_CONTENT_LIMIT = 4500;
const PLAN_OUTPUT_TOKENS = 2800;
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
export type AiCarouselResult = { plan?: CarouselPlan; warnings?: string[]; error?: string };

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

/** Tam metni paragraf veya cümle sınırından istem sınırına kısaltır. */
function trimContent(content: string) {
  if (content.length <= PROMPT_CONTENT_LIMIT) return content;
  const cut = content.slice(0, PROMPT_CONTENT_LIMIT);
  const end = Math.max(cut.lastIndexOf("\n\n"), cut.lastIndexOf(". "));
  return (end > PROMPT_CONTENT_LIMIT * 0.6 ? cut.slice(0, end + 1) : cut).trim();
}

function clean(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  const text = value
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .trim();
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

    const content = news ? trimContent(await getNewsContent(news.id)) : "";
    const material = news
      ? fenced(
          "haber",
          [
            `Başlık: ${news.title}`,
            `Kaynak: ${news.source}`,
            `Özet: ${news.summary}`,
            content ? `Tam metin:\n${content}` : "",
          ]
            .filter(Boolean)
            .join("\n"),
        ) + (notes ? `\n\nEditörün notu:\n${fenced("not", notes)}` : "")
      : fenced("konu", notes);
    const captionRule = news
      ? `Instagram açıklaması, haber özeti olarak üç kısa paragraf: (1) GİRİŞ: ne oldu, bir iki cümle; (2) GELİŞME: önemli ayrıntılar ve veriler, ${content ? "tam metinden seçerek" : "yalnızca özette olanlar"}; (3) SONUÇ: bunun öğrenciler ve sektör için anlamı, sonda kısa bir soru. Her paragraf en fazla 2-3 kısa cümle; telefonda rahat okunsun. Haberdeki kesinlik derecesini her cümlede koru ("tartışıyor"u, "planlıyor"u "yapacak" yapma), ayrı kalemlere ait rakamları tek rakamda birleştirme, haberde olmayanı ekleme, tam metinden cümle kopyalama. Paragraf başlığı ("Giriş:" gibi) yazma, hashtag yazma. En fazla 1200 karakter.`
      : "Instagram açıklaması: 2-4 kısa paragraf, öğrenciye ne kazandırdığını anlat, sonda kısa bir soru veya çağrı olsun. Hashtag yazma. En fazla 1200 karakter.";

    const result = await generateJson({
      system: clubVoice((await getClubSettings()).aiVoice),
      maxOutputTokens: PLAN_OUTPUT_TOKENS,
      prompt: `Aşağıdaki ${news ? "haberden" : "konudan"} kulübün Instagram hesabı için bir gönderi hazırla.

${material}

Yalnızca şu JSON nesnesiyle yanıt ver:
{
  "title": "Ekip içi takip için kısa gönderi adı (en fazla 80 karakter)",
  "slideHeading": "Görselde büyük yazacak çarpıcı başlık (en fazla 60 karakter)",
  "slideDetail": "Görselde başlığın altına gelecek tek cümle (en fazla 120 karakter)",
  "caption": ${JSON.stringify(captionRule)},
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

/**
 * Haberden carousel planı hazırlar: slayt metinleri, konu, palet, tipografi, görsel sorguları.
 * Plan doğrulanmadan kullanıcıya dönmez; kurala uymayan yanıtta sorunlar bildirilip bir kez daha denenir.
 * Kayıt veya yayın yapmaz; plan yalnızca editörü doldurmak için kullanılır.
 */
export async function generateCarouselPlan(input: { newsId: string }): Promise<AiCarouselResult> {
  const userId = await creatorId();
  if (!userId) return { error: "Yapay zekâ ile içerik hazırlama yetkin yok." };
  try {
    const news = await getNewsItem(String(input.newsId ?? ""));
    if (!news) return { error: "Haber bulunamadı veya silinmiş." };
    takeQuota(userId);

    const content = trimContent(await getNewsContent(news.id));
    const source: CarouselSource = {
      title: news.title,
      summary: news.summary,
      content,
      source: news.source,
      category: news.category,
      publishedAt: news.publishedAt,
      aiTopic: news.ai?.topic,
      aiReason: news.ai?.reason,
    };
    const material = fenced(
      "haber",
      [
        `Başlık: ${source.title}`,
        `Kaynak: ${source.source}`,
        `Kategori: ${source.category}`,
        source.publishedAt ? `Yayın tarihi: ${source.publishedAt.slice(0, 10)}` : "",
        `Özet: ${source.summary || "(özet yok)"}`,
        content ? `Tam metin:\n${content}` : "",
        source.aiReason ? `Kulüp için önemi (ön değerlendirme): ${source.aiReason}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    );
    const system = clubVoice((await getClubSettings()).aiVoice);
    const prompt = carouselPrompt(source, material);

    let result = validateCarouselPlan(
      // Yalnızca biçim hatası yeniden denenir; kota, ağ veya ayar hataları doğrudan kullanıcıya gider.
      await generateJson({ system, prompt, temperature: 0.7, maxOutputTokens: PLAN_OUTPUT_TOKENS, json: true }).catch(
        (error: unknown) => {
          if (error instanceof AiFormatError) return null;
          throw error;
        },
      ),
      source,
      true,
    );
    if (!result.ok) {
      result = validateCarouselPlan(
        await generateJson({
          system,
          prompt: carouselRetryPrompt(prompt, result.problems),
          temperature: 0.4,
          maxOutputTokens: PLAN_OUTPUT_TOKENS,
          json: true,
        }),
        source,
        false,
      );
    }
    if (!result.ok) {
      console.error("[yapay zekâ] Carousel planı reddedildi:", result.problems.join(" | "));
      throw new AiError("Yapay zekâ kullanılabilir bir carousel planı hazırlayamadı. Tekrar dene.");
    }
    return { plan: result.plan, warnings: result.warnings };
  } catch (error) {
    return { error: aiErrorMessage(error) };
  }
}

/**
 * Öğretici (bilgi) içerik: konu ve seviyeden carousel ya da tekli gönderi planı.
 * Haber kaynağı yoktur; doğrulayıcı sayı yerine değişebilen iddiaları (yüzde, yıl, sürüm) eler.
 */
export async function generateLearningPlan(input: {
  topic: string;
  level: LearningLevel;
  single: boolean;
}): Promise<AiCarouselResult> {
  const userId = await creatorId();
  if (!userId) return { error: "Yapay zekâ ile içerik hazırlama yetkin yok." };
  const topic = String(input.topic ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  if (topic.length < 3) return { error: 'Bir konu yaz (ör. "Python\'da listeler").' };
  const level: LearningLevel = learningLevels.includes(input.level) ? input.level : "baslangic";
  const single = input.single === true;
  try {
    takeQuota(userId);
    const source: CarouselSource = {
      mode: "bilgi",
      single,
      title: topic,
      summary: "",
      source: "",
      category: "bilgi",
    };
    const system = clubVoice((await getClubSettings()).aiVoice);
    const prompt = learningPrompt(topic, level, single, fenced("konu", `Konu: ${topic}`));

    let result = validateCarouselPlan(
      await generateJson({ system, prompt, temperature: 0.6, maxOutputTokens: PLAN_OUTPUT_TOKENS, json: true }).catch(
        (error: unknown) => {
          if (error instanceof AiFormatError) return null;
          throw error;
        },
      ),
      source,
      true,
    );
    if (!result.ok) {
      result = validateCarouselPlan(
        await generateJson({
          system,
          prompt: carouselRetryPrompt(prompt, result.problems),
          temperature: 0.3,
          maxOutputTokens: PLAN_OUTPUT_TOKENS,
          json: true,
        }),
        source,
        false,
      );
    }
    if (!result.ok) {
      console.error("[yapay zekâ] Bilgi planı reddedildi:", result.problems.join(" | "));
      throw new AiError("Yapay zekâ kullanılabilir bir içerik hazırlayamadı. Konuyu biraz daraltıp tekrar dene.");
    }
    return { plan: result.plan, warnings: result.warnings };
  } catch (error) {
    return { error: aiErrorMessage(error) };
  }
}
