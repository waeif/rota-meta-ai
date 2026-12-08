"use server";

import { refresh } from "next/cache";
import { hasPermission } from "@/lib/auth/session";
import { canvasSizes, type CanvasSizeId } from "@/lib/posts/design";
import { CAPTION_LIMIT } from "@/lib/posts/types";
import { createClient } from "@/lib/supabase/server";
import { getAccount, InstagramError, instagramConfigured, instagramErrorMessage, publishImages } from "./api";

const BUCKET = "club-images";
const FOLDER = "paylasim";
/** Instagram görselleri bu süre içinde indirir; bağlantı sonra geçersiz olur. */
const SIGNED_URL_SECONDS = 60 * 10;
const MAX_IMAGE_DATA = 5_500_000;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type InstagramStatus =
  { connected: true; username: string; accountType: string } | { connected: false; reason: string };

export type PublishResult = {
  ok?: boolean;
  permalink?: string;
  /** Instagram'daki açıklama gönderilenle birebir aynıysa true. */
  captionOk?: boolean;
  error?: string;
};

function pathOf(postId: string, batch: string, index: number) {
  return `${FOLDER}/${postId}/${batch}-${index}.jpg`;
}

/** Ayarlar sayfası ve paylaşım penceresi için bağlı hesabı kontrol eder. */
export async function getInstagramStatus(): Promise<InstagramStatus> {
  if (!(await hasPermission("content.approve"))) return { connected: false, reason: "Yetkin yok." };
  if (!instagramConfigured()) {
    return { connected: false, reason: "INSTAGRAM_ACCESS_TOKEN tanımlı değil." };
  }
  try {
    const account = await getAccount();
    return { connected: true, username: account.username, accountType: account.accountType };
  } catch (error) {
    return { connected: false, reason: instagramErrorMessage(error) };
  }
}

/**
 * Paylaşılacak bir slaytın JPEG kopyasını geçici klasöre yükler.
 * `batch`: tarayıcının bu paylaşım denemesi için ürettiği kimlik; aynı denemenin görsellerini gruplar.
 */
export async function uploadPublishImage(
  postId: string,
  batch: string,
  index: number,
  dataUrl: string,
): Promise<{ ok?: boolean; error?: string }> {
  if (!(await hasPermission("content.approve"))) return { error: "Instagram'da paylaşmak için yetkin yok." };
  if (!UUID_PATTERN.test(postId) || !UUID_PATTERN.test(batch)) return { error: "Geçersiz istek." };
  if (!Number.isInteger(index) || index < 0 || index > 9) return { error: "Geçersiz slayt." };

  const value = String(dataUrl ?? "");
  const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!match || value.length > MAX_IMAGE_DATA) return { error: "Slayt görseli hazırlanamadı." };
  const bytes = Buffer.from(match[1], "base64");
  if (!bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return { error: "Slayt görseli bozuk." };

  const supabase = await createClient();
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(pathOf(postId.toLowerCase(), batch.toLowerCase(), index), bytes, {
      contentType: "image/jpeg",
      upsert: false,
    });
  if (error) {
    const text = error.message.toLowerCase();
    if (text.includes("row-level security") || text.includes("unauthorized")) {
      return { error: "Görsel yüklenemedi: paylaşım klasörü izni yok. Instagram migration'ı çalıştırıldı mı?" };
    }
    return { error: "Slayt görseli yüklenemedi. Tekrar dene." };
  }
  return { ok: true };
}

function composeCaption(caption: string, hashtags: string[]) {
  const tags = hashtags.join(" ").trim();
  return [caption.trim(), tags].filter(Boolean).join("\n\n");
}

function sameText(a: string, b: string) {
  const normalize = (text: string) => text.normalize("NFC").replace(/\s+/g, " ").trim();
  return normalize(a) === normalize(b);
}

/**
 * Onaylanmış içeriği Instagram'da paylaşır. Yalnızca kullanıcının açık tıklamasıyla çağrılır.
 * Görseller önceden `uploadPublishImage` ile yüklenmiş olmalıdır.
 */
export async function publishPostToInstagram(postId: string, batch: string, count: number): Promise<PublishResult> {
  if (!(await hasPermission("content.approve"))) return { error: "Instagram'da paylaşmak için yetkin yok." };
  if (!UUID_PATTERN.test(postId) || !UUID_PATTERN.test(batch)) return { error: "Geçersiz istek." };
  const id = postId.toLowerCase();
  const group = batch.toLowerCase();
  const paths = Array.from({ length: Math.max(0, Math.min(10, Math.trunc(count))) }, (_, index) =>
    pathOf(id, group, index),
  );
  const supabase = await createClient();
  const cleanup = async () => {
    if (paths.length > 0) await supabase.storage.from(BUCKET).remove(paths);
  };

  const { data: post, error: readError } = await supabase
    .from("posts")
    .select("id, title, caption, hashtags, format, slides, status")
    .eq("id", id)
    .maybeSingle();
  if (readError || !post) {
    await cleanup();
    return { error: "İçerik bulunamadı." };
  }
  if (post.status !== "planlandi") {
    await cleanup();
    return { error: "Yalnızca onaylanmış içerik paylaşılabilir." };
  }

  const slides = Array.isArray(post.slides) ? (post.slides as { size?: string }[]) : [];
  const expected = post.format === "tekli" ? Math.min(1, slides.length) : slides.length;
  if (expected < 1 || expected > 10 || paths.length !== expected) {
    await cleanup();
    return { error: "Slayt sayısı içerikle uyuşmuyor. Sayfayı yenileyip tekrar dene." };
  }
  if (post.format === "carousel" && expected < 2) {
    await cleanup();
    return { error: "Carousel en az 2 slayt içermeli." };
  }
  const size = slides[0]?.size as CanvasSizeId | undefined;
  if (size === "hikaye" || (size && canvasSizes[size] && canvasSizes[size].height / canvasSizes[size].width > 1.25)) {
    await cleanup();
    return { error: "Hikâye boyutu (9:16) Instagram gönderisi olarak paylaşılamaz. Kare veya dikey boyut seç." };
  }

  const caption = composeCaption(String(post.caption ?? ""), Array.isArray(post.hashtags) ? post.hashtags : []);
  if (caption.length > CAPTION_LIMIT) {
    await cleanup();
    return { error: `Açıklama ve hashtag'ler birlikte ${CAPTION_LIMIT} karakteri aşıyor.` };
  }

  const { data: started, error: lockError } = await supabase.rpc("begin_post_publishing", { p_post: id });
  if (lockError || started !== true) {
    await cleanup();
    if (lockError?.code === "PGRST202") return { error: "Instagram migration'ı henüz çalıştırılmamış." };
    return { error: "Bu içerik şu an paylaşılıyor ya da artık onaylı değil. Sayfayı yenile." };
  }

  try {
    const { data: signed, error: signError } = await supabase.storage
      .from(BUCKET)
      .createSignedUrls(paths, SIGNED_URL_SECONDS);
    const urls = (signed ?? []).map((item) => item.signedUrl).filter((url): url is string => Boolean(url));
    if (signError || urls.length !== paths.length)
      throw new InstagramError("Slayt görselleri hazırlanamadı. Tekrar dene.");

    const media = await publishImages(urls, caption);

    const permalink = /^https:\/\/(www\.)?instagram\.com\//.test(media.permalink) ? media.permalink.slice(0, 300) : "";
    const { error: markError } = await supabase.rpc("mark_post_published", {
      p_post: id,
      p_media_id: media.id,
      p_permalink: permalink,
    });
    await cleanup();
    refresh();
    if (markError) {
      // Gönderi Instagram'da; yalnızca panele kaydedilemedi.
      return {
        ok: true,
        permalink,
        captionOk: media.caption ? sameText(media.caption, caption) : undefined,
        error: "Gönderi Instagram'da paylaşıldı ama panelde 'Yayınlandı' olarak işaretlenemedi.",
      };
    }
    return { ok: true, permalink, captionOk: media.caption ? sameText(media.caption, caption) : undefined };
  } catch (error) {
    await supabase.rpc("abort_post_publishing", { p_post: id });
    await cleanup();
    return { error: instagramErrorMessage(error) };
  }
}
