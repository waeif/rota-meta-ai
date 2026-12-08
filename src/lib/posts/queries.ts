import { createClient } from "@/lib/supabase/server";
import { parseStoredSlides } from "./design";
import { isPostStatus, type Post, type PostStatus } from "./types";

const COLUMNS = `
  id, title, caption, hashtags, cta, format, slides, status, source,
  news_id, source_title, source_url, source_name, source_summary,
  publish_at, review_note, author_label, reviewed_at, created_at,
  author:profiles!posts_author_id_fkey(full_name, email),
  reviewer:profiles!posts_reviewed_by_fkey(full_name, email)
`;
/** Instagram migration'ı çalıştırıldıysa eklenen alanlar; çalıştırılmadıysa sorgu bunlarsız tekrarlanır. */
const INSTAGRAM_COLUMNS = ", instagram_permalink";

type ProfileRef = { full_name: string; email: string } | null;

type PostRow = {
  id: string;
  title: string;
  caption: string;
  hashtags: string[];
  cta: string;
  format: string;
  slides: unknown;
  status: string;
  source: string;
  news_id: string | null;
  source_title: string | null;
  source_url: string | null;
  source_name: string | null;
  source_summary: string | null;
  publish_at: string | null;
  review_note: string | null;
  author_label: string | null;
  reviewed_at: string | null;
  created_at: string;
  author: ProfileRef;
  reviewer: ProfileRef;
  instagram_permalink?: string | null;
};

function profileName(profile: ProfileRef) {
  if (!profile) return null;
  return profile.full_name.trim() || profile.email.split("@")[0] || null;
}

function toSlides(value: unknown) {
  return parseStoredSlides(value);
}

function toPost(row: PostRow): Post {
  const slides = toSlides(row.slides);
  return {
    id: row.id,
    title: row.title,
    caption: row.caption,
    hashtags: row.hashtags,
    cta: row.cta,
    format: row.format === "carousel" ? "carousel" : "tekli",
    slides,
    slideCount: Math.max(slides.length, 1),
    status: isPostStatus(row.status) ? row.status : "taslak",
    source: row.source === "ai-haber" ? "ai-haber" : "manuel",
    news: row.source_url
      ? {
          newsId: row.news_id,
          title: row.source_title ?? "",
          url: row.source_url,
          name: row.source_name ?? "",
          summary: row.source_summary ?? "",
        }
      : null,
    author: row.author_label ?? profileName(row.author) ?? "Bilinmeyen kullanıcı",
    aiGenerated: row.author_label !== null,
    reviewer: profileName(row.reviewer),
    reviewedAt: row.reviewed_at,
    reviewNote: row.review_note,
    createdAt: row.created_at,
    publishAt: row.publish_at,
    instagramPermalink: row.instagram_permalink ?? null,
  };
}

type ListOptions = {
  statuses?: PostStatus[];
  orderBy?: "created_at" | "publish_at";
  ascending?: boolean;
  limit?: number;
};

export async function listPosts({
  statuses,
  orderBy = "created_at",
  ascending = false,
  limit = 300,
}: ListOptions = {}): Promise<{ posts: Post[]; error: boolean }> {
  const supabase = await createClient();
  const run = (columns: string) => {
    let query = supabase.from("posts").select(columns);
    if (statuses) query = query.in("status", statuses);
    return query.order(orderBy, { ascending, nullsFirst: false }).limit(limit).returns<PostRow[]>();
  };

  let { data, error } = await run(COLUMNS + INSTAGRAM_COLUMNS);
  if (error?.code === "42703") ({ data, error } = await run(COLUMNS));

  if (error || !data) return { posts: [], error: true };
  return { posts: data.map(toPost), error: false };
}

export async function countPostsByStatus(): Promise<Record<PostStatus, number>> {
  const supabase = await createClient();
  const { data } = await supabase.from("posts").select("status").returns<{ status: string }[]>();

  const counts: Record<PostStatus, number> = {
    taslak: 0,
    "onay-bekliyor": 0,
    planlandi: 0,
    yayinlandi: 0,
    reddedildi: 0,
  };
  for (const row of data ?? []) if (isPostStatus(row.status)) counts[row.status]++;
  return counts;
}
