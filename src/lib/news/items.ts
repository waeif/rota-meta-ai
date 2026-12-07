import { createClient } from "@/lib/supabase/server";
import { isAiTopic } from "./ai-topics";
import { isNewsCategory } from "./categories";
import type { NewsItem } from "./types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BASE_COLUMNS = "id, title, summary, category, source_name, link, published_at, fetched_at";
const AI_COLUMNS = "ai_score, ai_relevant, ai_topic, ai_reason";
/** Yeniden eskiye: veritabanı güncellemeleri sırayla çalıştırılmadıysa bir öncekine düşülür. */
const COLUMN_SETS = [`${BASE_COLUMNS}, ${AI_COLUMNS}, duplicate_of`, `${BASE_COLUMNS}, ${AI_COLUMNS}`, BASE_COLUMNS];
/** Postgres "sütun yok" hatası: veritabanı güncellemesi henüz çalıştırılmadıysa eski sütunlarla devam edilir. */
const UNDEFINED_COLUMN = "42703";

type NewsItemRow = {
  id: string;
  title: string;
  summary: string;
  category: string;
  source_name: string;
  link: string;
  published_at: string | null;
  fetched_at: string;
  ai_score?: number | null;
  ai_relevant?: boolean | null;
  ai_topic?: string | null;
  ai_reason?: string | null;
  duplicate_of?: string | null;
};

function toNewsItem(row: NewsItemRow): NewsItem {
  return {
    id: row.id,
    title: row.title,
    summary: row.summary,
    category: isNewsCategory(row.category) ? row.category : "teknoloji",
    source: row.source_name,
    sourceUrl: row.link,
    publishedAt: row.published_at ?? row.fetched_at,
    duplicateOf: row.duplicate_of ?? null,
    ai:
      typeof row.ai_score === "number"
        ? {
            score: row.ai_score,
            relevant: row.ai_relevant === true,
            topic: isAiTopic(row.ai_topic) ? row.ai_topic : "diger",
            reason: row.ai_reason ?? "",
          }
        : null,
  };
}

/** Haber merkezindeki (silinmemiş) haberleri en yeniden eskiye listeler. */
export async function listNews(limit = 150): Promise<{ items: NewsItem[]; error: boolean }> {
  const supabase = await createClient();
  const query = (columns: string) =>
    supabase
      .from("news_items")
      .select(columns)
      .is("dismissed_at", null)
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("fetched_at", { ascending: false })
      .limit(limit)
      .returns<NewsItemRow[]>();

  let result = await query(COLUMN_SETS[0]);
  for (const columns of COLUMN_SETS.slice(1)) {
    if (result.error?.code !== UNDEFINED_COLUMN) break;
    result = await query(columns);
  }
  const { data, error } = result;
  if (error || !data) return { items: [], error: true };
  return { items: data.map(toNewsItem), error: false };
}

export async function countRecentNews(days: number) {
  const supabase = await createClient();
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  const { count, error } = await supabase
    .from("news_items")
    .select("id", { count: "exact", head: true })
    .is("dismissed_at", null)
    .gte("fetched_at", since);
  return error ? 0 : (count ?? 0);
}

export async function getNewsItem(id: string): Promise<NewsItem | null> {
  if (!UUID_PATTERN.test(id)) return null;

  const supabase = await createClient();
  const query = (columns: string) =>
    supabase.from("news_items").select(columns).eq("id", id).is("dismissed_at", null).maybeSingle<NewsItemRow>();
  let result = await query(COLUMN_SETS[0]);
  for (const columns of COLUMN_SETS.slice(1)) {
    if (result.error?.code !== UNDEFINED_COLUMN) break;
    result = await query(columns);
  }
  return result.data ? toNewsItem(result.data) : null;
}

/**
 * Haberin beslemeden gelen tam metni (yalnızca yapay zekâ girdisi için; listelerde okunmaz).
 * Kaynak tam metin vermiyorsa veya veritabanı güncellemesi çalıştırılmadıysa boş döner.
 */
export async function getNewsContent(id: string): Promise<string> {
  if (!UUID_PATTERN.test(id)) return "";
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("news_items")
    .select("content")
    .eq("id", id)
    .is("dismissed_at", null)
    .maybeSingle<{ content: string | null }>();
  if (error) return "";
  return data?.content ?? "";
}
