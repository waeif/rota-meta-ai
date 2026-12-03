import { createClient } from "@/lib/supabase/server";
import { isNewsCategory, type NewsCategory } from "./categories";

export type NewsSource = {
  id: string;
  name: string;
  siteUrl: string;
  feedUrl: string;
  category: NewsCategory;
  isActive: boolean;
  lastFetchedAt: string | null;
  lastError: string | null;
  createdAt: string;
};

type NewsSourceRow = {
  id: string;
  name: string;
  site_url: string;
  feed_url: string;
  category: string;
  is_active: boolean;
  last_fetched_at: string | null;
  last_error: string | null;
  created_at: string;
};

/** Haber kaynaklarını listeler. RLS gereği yalnızca Ana Admin için kayıt döner. */
export async function listNewsSources(): Promise<{ sources: NewsSource[]; error: boolean }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("news_sources")
    .select("id, name, site_url, feed_url, category, is_active, last_fetched_at, last_error, created_at")
    .order("created_at", { ascending: true })
    .returns<NewsSourceRow[]>();

  if (error || !data) return { sources: [], error: true };

  return {
    error: false,
    sources: data.map((row) => ({
      id: row.id,
      name: row.name,
      siteUrl: row.site_url,
      feedUrl: row.feed_url,
      category: isNewsCategory(row.category) ? row.category : "teknoloji",
      isActive: row.is_active,
      lastFetchedAt: row.last_fetched_at,
      lastError: row.last_error,
      createdAt: row.created_at,
    })),
  };
}
