import { createAdminClient } from "@/lib/supabase/admin";
import { evaluateNewsIfPending } from "./evaluate";
import { feedErrorMessage, resolveFeed } from "./feed";

/** Bir kaynak en son bu süreden önce çekildiyse otomatik olarak yeniden çekilir. */
const STALE_AFTER_MS = 30 * 60 * 1000;
const MAX_ITEMS_PER_SOURCE = 30;
const MAX_LINK_LENGTH = 1000;

export type IngestResult = {
  sources: number;
  added: number;
  failed: number;
};

type SourceRow = { id: string; name: string; feed_url: string; category: string };

type AdminClient = ReturnType<typeof createAdminClient>;

/** Daha önce tam metni olmadan kaydedilmiş haberlere, beslemede artık varsa tam metni ekler. */
async function backfillContent(supabase: AdminClient, rows: { link: string; content: string }[]) {
  const withContent = rows.filter((row) => row.content);
  if (withContent.length === 0) return;
  const { data } = await supabase
    .from("news_items")
    .select("link")
    .in(
      "link",
      withContent.map((row) => row.link),
    )
    .eq("content", "")
    .returns<{ link: string }[]>();
  for (const { link } of data ?? []) {
    const row = withContent.find((item) => item.link === link);
    if (row) await supabase.from("news_items").update({ content: row.content }).eq("link", link).eq("content", "");
  }
}

async function ingestSource(source: SourceRow) {
  const supabase = createAdminClient();
  const fetchedAt = new Date().toISOString();

  async function finish(lastError: string | null, added: number) {
    await supabase
      .from("news_sources")
      .update({ last_fetched_at: fetchedAt, last_error: lastError?.slice(0, 500) ?? null })
      .eq("id", source.id);
    return { added, failed: lastError !== null };
  }

  let feed;
  try {
    feed = await resolveFeed(source.feed_url);
  } catch (error) {
    return finish(feedErrorMessage(error), 0);
  }

  const unique = new Map(feed.items.map((item) => [item.link, item]));
  const rows = [...unique.values()]
    .filter((item) => item.link.length <= MAX_LINK_LENGTH)
    .slice(0, MAX_ITEMS_PER_SOURCE)
    .map((item) => ({
      source_id: source.id,
      source_name: source.name,
      category: source.category,
      title: item.title,
      link: item.link,
      summary: item.summary,
      content: item.content,
      published_at: item.publishedAt,
    }));

  let result = await supabase
    .from("news_items")
    .upsert(rows, { onConflict: "link", ignoreDuplicates: true })
    .select("id");
  // Tam metin sütunu henüz eklenmediyse (migration çalıştırılmadıysa) eski biçimde kaydet.
  const missingContent = result.error && (result.error.code === "42703" || result.error.code === "PGRST204");
  if (missingContent) {
    const legacy = rows.map((row) => ({
      source_id: row.source_id,
      source_name: row.source_name,
      category: row.category,
      title: row.title,
      link: row.link,
      summary: row.summary,
      published_at: row.published_at,
    }));
    result = await supabase
      .from("news_items")
      .upsert(legacy, { onConflict: "link", ignoreDuplicates: true })
      .select("id");
  }
  if (result.error) return finish("Haberler veritabanına kaydedilemedi.", 0);
  if (!missingContent) await backfillContent(supabase, rows);

  return finish(null, result.data?.length ?? 0);
}

/** Tüm aktif kaynaklardan yeni haberleri çeker. Daha önce eklenmiş veya silinmiş haberler tekrar eklenmez. */
export async function ingestNews(): Promise<IngestResult> {
  const supabase = createAdminClient();
  const { data: sources, error } = await supabase
    .from("news_sources")
    .select("id, name, feed_url, category")
    .eq("is_active", true)
    .returns<SourceRow[]>();
  if (error || !sources) throw new Error("Haber kaynakları okunamadı.");

  const results = await Promise.all(sources.map(ingestSource));
  return {
    sources: sources.length,
    added: results.reduce((sum, result) => sum + result.added, 0),
    failed: results.filter((result) => result.failed).length,
  };
}

let running: Promise<unknown> | null = null;

/** Son çekimin üzerinden yeterince zaman geçtiyse haberleri çeker; aynı anda tek çekim çalışır. */
export async function ingestNewsIfStale() {
  if (running) return;

  const supabase = createAdminClient();
  const { data } = await supabase
    .from("news_sources")
    .select("last_fetched_at")
    .eq("is_active", true)
    .order("last_fetched_at", { ascending: true, nullsFirst: true })
    .limit(1)
    .maybeSingle<{ last_fetched_at: string | null }>();
  if (!data) return;

  const oldest = data.last_fetched_at ? new Date(data.last_fetched_at).getTime() : 0;
  if (Date.now() - oldest < STALE_AFTER_MS) return;

  running = ingestNews().finally(() => {
    running = null;
  });
  await running.catch(() => undefined);
}

/** Sayfa yanıtından sonra çalışır: gerekirse haberleri çeker, sonra puanlanmamışları yapay zekâya değerlendirtir. */
export async function refreshNewsInBackground() {
  await ingestNewsIfStale().catch(() => undefined);
  await evaluateNewsIfPending().catch(() => undefined);
}
