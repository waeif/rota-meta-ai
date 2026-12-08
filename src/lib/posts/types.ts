import type { Tone } from "@/components/ui/tone";
import type { SlideDesign } from "./design";

export const postStatuses = ["taslak", "onay-bekliyor", "planlandi", "yayinlandi", "reddedildi"] as const;
export type PostStatus = (typeof postStatuses)[number];
export type PostSource = "ai-haber" | "manuel";
export type PostFormat = "tekli" | "carousel";

export const CAPTION_LIMIT = 2200;
export const HASHTAG_LIMIT = 30;

export const postStatusMeta: Record<PostStatus, { label: string; tone: Tone }> = {
  taslak: { label: "Taslak", tone: "neutral" },
  "onay-bekliyor": { label: "Onay Bekliyor", tone: "warning" },
  planlandi: { label: "Planlandı", tone: "info" },
  yayinlandi: { label: "Yayınlandı", tone: "success" },
  reddedildi: { label: "Reddedildi", tone: "danger" },
};

export const postSourceLabels: Record<PostSource, string> = {
  "ai-haber": "AI Haber",
  manuel: "Manuel",
};

export const postFormatLabels: Record<PostFormat, string> = {
  tekli: "Tekli Gönderi",
  carousel: "Carousel",
};

export type PostSlide = SlideDesign;

export type PostNewsSource = {
  newsId: string | null;
  title: string;
  url: string;
  name: string;
  summary: string;
};

export type Post = {
  id: string;
  title: string;
  caption: string;
  hashtags: string[];
  cta: string;
  format: PostFormat;
  slides: PostSlide[];
  slideCount: number;
  status: PostStatus;
  source: PostSource;
  news: PostNewsSource | null;
  author: string;
  /** Yapay zekâ tarafından hazırlandıysa true */
  aiGenerated: boolean;
  reviewer: string | null;
  reviewedAt: string | null;
  reviewNote: string | null;
  createdAt: string;
  /** Planlanan ya da gerçekleşen yayın zamanı; taslaklarda boş olabilir. */
  publishAt: string | null;
  /** Instagram'da paylaşıldıysa gönderinin bağlantısı. */
  instagramPermalink: string | null;
};

export function isPostStatus(value: unknown): value is PostStatus {
  return typeof value === "string" && (postStatuses as readonly string[]).includes(value);
}

/** Boşluk veya virgülle ayrılmış metni benzersiz `#etiket` listesine çevirir. */
export function parseHashtags(input: string) {
  const tags = input
    .split(/[\s,]+/)
    .map((tag) => tag.replace(/^#+/, "").replace(/[^\p{L}\p{N}_]/gu, ""))
    .filter(Boolean)
    .map((tag) => `#${tag}`);
  return Array.from(new Set(tags));
}
