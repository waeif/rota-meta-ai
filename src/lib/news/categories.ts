export const newsCategories = ["yapay-zeka", "yazilim", "teknoloji", "ai-araclari", "sirketler"] as const;

export type NewsCategory = (typeof newsCategories)[number];

export const newsCategoryLabels: Record<NewsCategory, string> = {
  "yapay-zeka": "Yapay Zekâ",
  yazilim: "Yazılım",
  teknoloji: "Teknoloji",
  "ai-araclari": "Yeni AI Araçları",
  sirketler: "Şirket Gelişmeleri",
};

export function isNewsCategory(value: unknown): value is NewsCategory {
  return typeof value === "string" && (newsCategories as readonly string[]).includes(value);
}
