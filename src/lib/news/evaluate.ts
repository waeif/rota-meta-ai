import { aiConfigured, aiErrorMessage, generateJson } from "@/lib/ai/provider";
import { CLUB_VOICE, fenced } from "@/lib/ai/prompts";
import { createAdminClient } from "@/lib/supabase/admin";
import { aiTopics, isAiTopic, type AiTopic } from "./ai-topics";

/** Tek istekte değerlendirilen haber sayısı; ücretsiz kotayı korumak için haberler toplu gönderilir. */
const BATCH_SIZE = 10;
const MAX_ATTEMPTS = 3;
/** Kuyruk boşken bile tekrar bakmadan önce beklenen süre. */
const MIN_INTERVAL_MS = 2 * 60 * 1000;
/** Daha eski haberleri puanlamaya kota harcanmaz. */
const LOOKBACK_DAYS = 7;

type PendingRow = { id: string; title: string; summary: string; source_name: string; ai_attempts: number };

export type EvaluationResult = { evaluated: number; failed: number; error?: string };

type Verdict = { score: number; relevant: boolean; topic: AiTopic; reason: string };

function parseVerdict(value: unknown): Verdict | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const score = typeof record.score === "number" ? Math.round(record.score) : Number.NaN;
  if (!Number.isFinite(score) || score < 1 || score > 10) return null;
  const topic = isAiTopic(record.topic) ? record.topic : "diger";
  const reason = typeof record.reason === "string" ? record.reason.replace(/\s+/g, " ").trim().slice(0, 280) : "";
  return { score, relevant: record.relevant === true, topic, reason };
}

async function evaluateBatch(rows: PendingRow[]) {
  const list = rows
    .map((row, index) => fenced(`haber-${index + 1}`, `Başlık: ${row.title}\nKaynak: ${row.source_name}\nÖzet: ${row.summary.slice(0, 500)}`))
    .join("\n\n");

  const result = await generateJson({
    system: CLUB_VOICE,
    temperature: 0.2,
    prompt: `Aşağıdaki ${rows.length} haberi kulübün Instagram hesabında paylaşmaya uygunluk açısından değerlendir.
Yüksek puan: öğrencilerin kariyerine, yazılım ve yapay zekâ becerilerine, staj/iş/burs/yarışma fırsatlarına, girişimciliğe doğrudan dokunan haberler.
Düşük puan: magazin, siyaset, suç, borsa/kripto spekülasyonu, yalnızca ürün reklamı, öğrenciye faydası olmayan şirket içi gelişmeler.

${list}

Yalnızca şu JSON nesnesiyle yanıt ver; "items" dizisinde her haber için sırayla bir öğe olsun:
{
  "items": [
    { "index": 1, "score": 1-10 arası tam sayı, "relevant": true/false, "topic": "${aiTopics.join(" | ")}", "reason": "Türkçe tek kısa cümle" }
  ]
}`,
  });

  const items = Array.isArray(result.items) ? result.items : [];
  const verdicts = new Map<number, Verdict>();
  for (const item of items) {
    if (typeof item !== "object" || item === null) continue;
    const index = Number((item as Record<string, unknown>).index);
    const verdict = parseVerdict(item);
    if (Number.isInteger(index) && index >= 1 && index <= rows.length && verdict) verdicts.set(index - 1, verdict);
  }
  return verdicts;
}

/** Puanlanmamış en yeni haberleri yapay zekâya değerlendirtir ve sonucu kaydeder. */
export async function evaluatePendingNews(limit = BATCH_SIZE): Promise<EvaluationResult> {
  if (!aiConfigured()) return { evaluated: 0, failed: 0 };

  const supabase = createAdminClient();
  const since = new Date(Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000).toISOString();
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
  if (error) return { evaluated: 0, failed: 0, error: "Değerlendirilecek haberler okunamadı. Veritabanı güncellemesini çalıştırdın mı?" };
  if (!data || data.length === 0) return { evaluated: 0, failed: 0 };

  let verdicts: Map<number, Verdict>;
  try {
    verdicts = await evaluateBatch(data);
  } catch (batchError) {
    // Ağ, kota veya anahtar sorunu haberin suçu değil: deneme sayacı artmaz, sonraki turda yeniden denenir.
    return { evaluated: 0, failed: data.length, error: aiErrorMessage(batchError) };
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
          }
        : { ai_attempts: row.ai_attempts + 1 };
      return supabase.from("news_items").update(changes).eq("id", row.id);
    }),
  );
  const evaluated = data.filter((_, index) => verdicts.has(index) && !updates[index]?.error).length;
  return { evaluated, failed: data.length - evaluated };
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
