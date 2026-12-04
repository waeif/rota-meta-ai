"use server";

import { refresh } from "next/cache";
import { hasPermission } from "@/lib/auth/session";
import { fromIstanbulInputValue } from "@/lib/format";
import { getNewsItem } from "@/lib/news/items";
import { createClient } from "@/lib/supabase/server";
import { slidesForSave } from "./design";
import { CAPTION_LIMIT, HASHTAG_LIMIT, parseHashtags, type PostFormat, type PostStatus } from "./types";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const NOTE_LIMIT = 500;

export type PostActionResult = { error?: string; id?: string; status?: PostStatus };

type ContentInput = {
  title: string;
  caption: string;
  hashtags: string[];
};

function validateContent(input: ContentInput, forApproval: boolean) {
  const title = String(input.title ?? "").trim();
  const caption = String(input.caption ?? "").trim();
  const hashtags = parseHashtags((Array.isArray(input.hashtags) ? input.hashtags : []).join(" "));

  const problems: string[] = [];
  if (!title) problems.push("Gönderi başlığını gir.");
  if (title.length > 200) problems.push("Başlık en fazla 200 karakter olabilir.");
  if (forApproval && !caption) problems.push("Açıklama metnini gir.");
  if (caption.length > CAPTION_LIMIT) problems.push(`Açıklama en fazla ${CAPTION_LIMIT} karakter olabilir.`);
  if (hashtags.length > HASHTAG_LIMIT) problems.push(`En fazla ${HASHTAG_LIMIT} hashtag kullanılabilir.`);

  return { values: { title, caption, hashtags }, error: problems[0] };
}

function databaseError(code: string | undefined, fallback: string) {
  if (code === "42501") return "Bu işlem için yetkin yok.";
  if (code === "P0001") return "Bu içerik şu anki durumunda değiştirilemez.";
  return fallback;
}

export type SavePostInput = ContentInput & {
  id?: string;
  format: PostFormat;
  slides?: unknown;
  newsId?: string;
  submit: boolean;
};

/** İçerik Stüdyosu'ndan taslak kaydeder veya onaya gönderir. */
export async function savePost(input: SavePostInput): Promise<PostActionResult> {
  if (!(await hasPermission("content.create"))) return { error: "İçerik oluşturma yetkin yok." };

  const submit = input.submit === true;
  const { values, error } = validateContent(input, submit);
  if (error) return { error };

  const status: PostStatus = submit ? "onay-bekliyor" : "taslak";
  const format: PostFormat = input.format === "carousel" ? "carousel" : "tekli";
  const prepared = slidesForSave(input.slides ?? []);
  if ("error" in prepared) return prepared;
  const slides = format === "carousel" ? prepared.slides : prepared.slides.slice(0, 1);
  const supabase = await createClient();

  if (input.id) {
    if (!UUID_PATTERN.test(input.id)) return { error: "Geçersiz içerik." };
    const { data, error: updateError } = await supabase
      .from("posts")
      .update({ ...values, format, status, slides })
      .eq("id", input.id)
      .in("status", ["taslak", "onay-bekliyor", "reddedildi"])
      .select("id")
      .maybeSingle();
    if (updateError) return { error: databaseError(updateError.code, "İçerik kaydedilemedi. Tekrar dene.") };
    if (!data) return { error: "Bu içerik onaylandığı veya yayınlandığı için stüdyodan değiştirilemez." };
    refresh();
    return { id: input.id, status };
  }

  const news = input.newsId ? await getNewsItem(input.newsId) : null;
  const { data, error: insertError } = await supabase
    .from("posts")
    .insert({
      ...values,
      format,
      status,
      slides,
      source: news ? "ai-haber" : "manuel",
      news_id: news?.id ?? null,
      source_title: news?.title ?? null,
      source_url: news?.sourceUrl ?? null,
      source_name: news?.source ?? null,
      source_summary: news?.summary ?? null,
    })
    .select("id")
    .single();
  if (insertError || !data) return { error: databaseError(insertError?.code, "İçerik kaydedilemedi. Tekrar dene.") };

  refresh();
  return { id: data.id, status };
}

export type ReviewEditInput = ContentInput & { publishAt: string };

/** Onay Merkezi'nde açıklama, hashtag ve yayın zamanını düzenler. */
export async function updatePostReview(id: string, input: ReviewEditInput): Promise<PostActionResult> {
  if (!(await hasPermission("content.approve"))) return { error: "İçerik düzenleme yetkin yok." };
  if (!UUID_PATTERN.test(id)) return { error: "Geçersiz içerik." };

  const { values, error } = validateContent(input, true);
  if (error) return { error };
  const publishAt = input.publishAt ? fromIstanbulInputValue(input.publishAt) : null;
  if (input.publishAt && !publishAt) return { error: "Yayın zamanı geçersiz." };

  const supabase = await createClient();
  const { data, error: updateError } = await supabase
    .from("posts")
    .update({ ...values, publish_at: publishAt })
    .eq("id", id)
    .neq("status", "yayinlandi")
    .select("status")
    .maybeSingle();
  if (updateError) return { error: databaseError(updateError.code, "Değişiklikler kaydedilemedi. Tekrar dene.") };
  if (!data) return { error: "İçerik bulunamadı veya yayınlanmış." };

  refresh();
  return { id, status: data.status as PostStatus };
}

export type Decision = "approve" | "reject" | "reset";

/** Onaylar (yayın takvimine alır), reddeder ya da kararı geri alıp tekrar onaya düşürür. */
export async function decidePost(
  id: string,
  decision: Decision,
  options: { publishAt?: string; note?: string } = {},
): Promise<PostActionResult> {
  if (!(await hasPermission("content.approve"))) return { error: "Onay yetkin yok." };
  if (!UUID_PATTERN.test(id)) return { error: "Geçersiz içerik." };

  const supabase = await createClient();
  const note = String(options.note ?? "").trim().slice(0, NOTE_LIMIT) || null;
  let changes: Record<string, string | null>;
  let fromStatuses: PostStatus[];

  if (decision === "approve") {
    const publishAt = options.publishAt ? fromIstanbulInputValue(options.publishAt) : null;
    if (!publishAt) return { error: "Onaylamak için bir yayın zamanı seç." };
    changes = { status: "planlandi", publish_at: publishAt, review_note: null };
    fromStatuses = ["onay-bekliyor"];
  } else if (decision === "reject") {
    changes = { status: "reddedildi", review_note: note };
    fromStatuses = ["onay-bekliyor"];
  } else {
    changes = { status: "onay-bekliyor", review_note: null };
    fromStatuses = ["planlandi", "reddedildi"];
  }

  const { data, error } = await supabase
    .from("posts")
    .update(changes)
    .eq("id", id)
    .in("status", fromStatuses)
    .select("status")
    .maybeSingle();
  if (error) return { error: databaseError(error.code, "Karar kaydedilemedi. Tekrar dene.") };
  if (!data) return { error: "İçeriğin durumu değişmiş. Sayfayı yenileyip tekrar dene." };

  refresh();
  return { id, status: data.status as PostStatus };
}
