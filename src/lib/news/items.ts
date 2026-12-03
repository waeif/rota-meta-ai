import { createClient } from "@/lib/supabase/server";
import { isNewsCategory } from "./categories";
import type { NewsItem } from "./types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLUMNS = "id, title, summary, category, source_name, link, published_at, fetched_at";

type NewsItemRow = {
  id: string;
  title: string;
  summary: string;
  category: string;
  source_name: string;
  link: string;
  published_at: string | null;
  fetched_at: string;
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
  };
}

/** Haber merkezindeki (silinmemiş) haberleri en yeniden eskiye listeler. */
export async function listNews(limit = 150): Promise<{ items: NewsItem[]; error: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("news_items")
    .select(COLUMNS)
    .is("dismissed_at", null)
    .order("published_at", { ascending: false, nullsFirst: false })
    .order("fetched_at", { ascending: false })
    .limit(limit)
    .returns<NewsItemRow[]>();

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
  const { data } = await supabase
    .from("news_items")
    .select(COLUMNS)
    .eq("id", id)
    .is("dismissed_at", null)
    .maybeSingle<NewsItemRow>();
  return data ? toNewsItem(data) : null;
}
