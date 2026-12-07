import { aiConfigured, aiErrorMessage, generateJson } from "@/lib/ai/provider";
import { clubVoice, fenced } from "@/lib/ai/prompts";
import {
  getClubSettingsForBackground,
  type ClubSettings,
} from "@/lib/settings/club-settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { aiTopics, isAiTopic, type AiTopic } from "./ai-topics";

/** Tek istekte değerlendirilen haber sayısı; ücretsiz kotayı korumak için haberler toplu gönderilir. */
const BATCH_SIZE = 10;
const MAX_ATTEMPTS = 3;
/** Kuyruk boşken bile tekrar bakmadan önce beklenen süre. */
const MIN_INTERVAL_MS = 2 * 60 * 1000;
/** Daha eski haberleri puanlamaya kota harcanmaz. */
const LOOKBACK_DAYS = 7;
/** Aynı olay karşılaştırması için bakılan önceki haberler. */
const DUPLICATE_WINDOW_DAYS = 3;
const MAX_REFERENCES = 30;
/** Postgres "sütun yok": duplicate_of güncellemesi henüz çalıştırılmadıysa tekrar tespiti atlanır. */
const UNDEFINED_COLUMN = "42703";

type PendingRow = {
  id: string;
  title: string;
  summary: string;
  source_name: string;
  ai_attempts: number;
};
type ReferenceRow = { id: string; title: string; source_name: string };

export type EvaluationResult = {
  evaluated: number;
  failed: number;
  duplicates?: number;
  disabled?: boolean;
  error?: string;
};

type Verdict = {
  score: number;
  relevant: boolean;
  topic: AiTopic;
  reason: string;
  duplicateOf: string | null;
};

function parseVerdict(value: unknown): Verdict | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const score =
    typeof record.score === "number" ? Math.round(record.score) : Number.NaN;
  if (!Number.isFinite(score) || score < 1 || score > 10) return null;
  const topic = isAiTopic(record.topic) ? record.topic : "diger";
  const reason =
    typeof record.reason === "string"
      ? record.reason.replace(/\s+/g, " ").trim().slice(0, 280)
      : "";
  const duplicateOf =
    typeof record.duplicateOf === "string"
      ? record.duplicateOf.trim().toUpperCase()
      : null;
  return {
    score,
    relevant: record.relevant === true,
    topic,
    reason,
    duplicateOf,
  };
}

/** Başlığı karşılaştırma için sadeleştirir (büyük/küçük harf, noktalama, fazla boşluk). */
function normalizeTitle(title: string) {
  return title
    .toLocaleLowerCase("tr-TR")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’‘`´]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const DEFAULT_GUIDE = `Yüksek puan: öğrencilerin kariyerine, yazılım ve yapay zekâ becerilerine, staj/iş/burs/yarışma fırsatlarına, girişimciliğe doğrudan dokunan haberler.
Düşük puan: magazin, siyaset, suç, borsa/kripto spekülasyonu, yalnızca ürün reklamı, öğrenciye faydası olmayan şirket içi gelişmeler.`;

async function evaluateBatch(
  rows: PendingRow[],
  references: ReferenceRow[],
  settings: ClubSettings,
) {
  const list = rows
    .map((row, index) =>
      fenced(
        `H${index + 1}`,
        `Başlık: ${row.title}\nKaynak: ${row.source_name}\nÖzet: ${row.summary.slice(0, 500)}`,
      ),
    )
    .join("\n\n");
  const referenceList = references
    .map((row, index) => `K${index + 1}. [${row.source_name}] ${row.title}`)
    .join("\n");
  const duplicateRules =
    references.length > 0 || rows.length > 1
      ? `

AYNI OLAY KONTROLÜ:
Daha önce işlenen haberler:
${fenced("onceki-haberler", referenceList || "(yok)")}
Bir haber, yukarıdaki K haberlerinden biriyle ya da kendinden ÖNCEKİ bir H haberiyle AYNI OLAYI/DUYURUYU anlatıyorsa "duplicateOf" alanına onun kodunu yaz (ör. "K3" veya "H1"). Yalnızca konu benzerliği yetmez; aynı şirketin aynı duyurusu, aynı olay, aynı ürün lansmanı olmalı. Emin değilsen null yaz.`
      : "";

  const result = await generateJson({
    system: clubVoice(settings.aiVoice),
    temperature: 0.2,
    prompt: `Aşağıdaki ${rows.length} haberi kulübün Instagram hesabında paylaşmaya uygunluk açısından değerlendir.
${settings.aiEvaluationGuide.trim() || DEFAULT_GUIDE}

${list}${duplicateRules}

Yalnızca şu JSON nesnesiyle yanıt ver; "items" dizisinde her haber için sırayla bir öğe olsun:
{
  "items": [
    { "index": 1, "score": 1-10 arası tam sayı, "relevant": true/false, "topic": "${aiTopics.join(" | ")}", "reason": "Türkçe tek kısa cümle", "duplicateOf": null }
  ]
}`,
  });

  const items = Array.isArray(result.items) ? result.items : [];
  const verdicts = new Map<number, Verdict>();
  for (const item of items) {
    if (typeof item !== "object" || item === null) continue;
    const index = Number((item as Record<string, unknown>).index);
    const verdict = parseVerdict(item);
    if (
      Number.isInteger(index) &&
      index >= 1 &&
      index <= rows.length &&
      verdict
    )
      verdicts.set(index - 1, verdict);
  }
  return verdicts;
}

/** Puanlanmamış en yeni haberleri yapay zekâya değerlendirtir ve sonucu kaydeder. */
export async function evaluatePendingNews(
  limit = BATCH_SIZE,
): Promise<EvaluationResult> {
  if (!aiConfigured()) return { evaluated: 0, failed: 0 };
  const settings = await getClubSettingsForBackground();
  if (!settings.autoEvaluate)
    return { evaluated: 0, failed: 0, disabled: true };

  const supabase = createAdminClient();
  const since = new Date(
    Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();
  const { data, error } = await supabase
    .from("news_items")
    .select("id, title, summary, source_name, ai_attempts")
    .is("ai_evaluated_at", null)
    .is("dismissed_at", null)
    .lt("ai_attempts", MAX_ATTEMPTS)
    .gte("fetched_at", since)
    .order("fetched_at", { ascending: false })
    .limit(Math.min(limit, BATCH_SIZE))
    .returns<PendingRow[]>();
  if (error)
    return {
      evaluated: 0,
      failed: 0,
      error:
        "Değerlendirilecek haberler okunamadı. Veritabanı güncellemesini çalıştırdın mı?",
    };
  if (!data || data.length === 0) return { evaluated: 0, failed: 0 };

  const duplicateSince = new Date(
    Date.now() - DUPLICATE_WINDOW_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();
  const referenceQuery = await supabase
    .from("news_items")
    .select("id, title, source_name")
    .not("ai_evaluated_at", "is", null)
    .is("dismissed_at", null)
    .is("duplicate_of", null)
    .gte("fetched_at", duplicateSince)
    .order("fetched_at", { ascending: false })
    .limit(MAX_REFERENCES)
    .returns<ReferenceRow[]>();
  const duplicatesEnabled = referenceQuery.error?.code !== UNDEFINED_COLUMN;
  const references = duplicatesEnabled ? (referenceQuery.data ?? []) : [];

  let verdicts: Map<number, Verdict>;
  try {
    verdicts = await evaluateBatch(data, references, settings);
  } catch (batchError) {
    // Ağ, kota veya anahtar sorunu haberin suçu değil: deneme sayacı artmaz, sonraki turda yeniden denenir.
    return {
      evaluated: 0,
      failed: data.length,
      error: aiErrorMessage(batchError),
    };
  }

  // Tekrar bağlantılarını çöz: önce birebir aynı başlık, sonra yapay zekânın verdiği kod.
  const duplicateOf = new Map<number, string>();
  if (duplicatesEnabled) {
    const byTitle = new Map(
      references.map((row) => [normalizeTitle(row.title), row.id]),
    );
    data.forEach((row, index) => {
      const key = normalizeTitle(row.title);
      const exact = byTitle.get(key);
      const code = verdicts.get(index)?.duplicateOf ?? "";
      const referenceIndex = /^K\d+$/.test(code)
        ? Number(code.slice(1)) - 1
        : -1;
      const batchIndex = /^H\d+$/.test(code) ? Number(code.slice(1)) - 1 : -1;
      let target: string | undefined = exact;
      if (!target && referenceIndex >= 0)
        target = references[referenceIndex]?.id;
      if (!target && batchIndex >= 0 && batchIndex < index)
        target = duplicateOf.get(batchIndex) ?? data[batchIndex]?.id;
      if (target && target !== row.id) duplicateOf.set(index, target);
      else if (!byTitle.has(key)) byTitle.set(key, row.id);
    });
  }

  const evaluatedAt = new Date().toISOString();
  const updates = await Promise.all(
    data.map((row, index) => {
      const verdict = verdicts.get(index);
      const changes = verdict
        ? {
            ai_score: verdict.score,
            ai_relevant: verdict.relevant,
            ai_topic: verdict.topic,
            ai_reason: verdict.reason || null,
            ai_evaluated_at: evaluatedAt,
            ...(duplicatesEnabled
              ? { duplicate_of: duplicateOf.get(index) ?? null }
              : {}),
          }
        : { ai_attempts: row.ai_attempts + 1 };
      return supabase.from("news_items").update(changes).eq("id", row.id);
    }),
  );
  const evaluated = data.filter(
    (_, index) => verdicts.has(index) && !updates[index]?.error,
  ).length;
  const duplicates = [...duplicateOf.keys()].filter(
    (index) => verdicts.has(index) && !updates[index]?.error,
  ).length;

  // Yeni önerilen haber varsa yöneticilere tek bildirim (okunmamış bildirim varsa sayısı artar).
  const recommended = data.filter((_, index) => {
    const verdict = verdicts.get(index);
    return (
      verdict !== undefined &&
      !updates[index]?.error &&
      verdict.relevant &&
      verdict.score >= settings.recommendedScore &&
      !duplicateOf.has(index)
    );
  }).length;
  if (recommended > 0) {
    const { error: notifyError } = await supabase.rpc(
      "notify_news_recommended",
      { p_count: recommended },
    );
    // Bildirim tablosu henüz kurulmamış olabilir; puanlamayı etkilemez.
    if (notifyError && notifyError.code !== "PGRST202") {
      console.error("[bildirim] Öneri bildirimi yazılamadı:", notifyError.code);
    }
  }
  return { evaluated, failed: data.length - evaluated, duplicates };
}

let running: Promise<unknown> | null = null;
let lastRun = 0;

/** Arka planda kuyrukta bekleyen haberleri değerlendirir; aynı anda tek iş çalışır. */
export async function evaluateNewsIfPending() {
  if (running || Date.now() - lastRun < MIN_INTERVAL_MS) return;
  lastRun = Date.now();
  running = evaluatePendingNews().finally(() => {
    running = null;
  });
  await running.catch(() => undefined);
}
