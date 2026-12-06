export const aiTopics = ["kariyer", "yazilim", "yapay-zeka", "girisimcilik", "firsat", "genel-teknoloji", "diger"] as const;

export type AiTopic = (typeof aiTopics)[number];

export const aiTopicLabels: Record<AiTopic, string> = {
  kariyer: "Kariyer",
  yazilim: "Yazılım",
  "yapay-zeka": "Yapay Zekâ",
  girisimcilik: "Girişimcilik",
  firsat: "Fırsat",
  "genel-teknoloji": "Genel Teknoloji",
  diger: "Diğer",
};

/** "Önerilenler" filtresine girmek için gereken en düşük yapay zekâ puanı. */
export const RECOMMENDED_SCORE = 7;

export function isAiTopic(value: unknown): value is AiTopic {
  return typeof value === "string" && (aiTopics as readonly string[]).includes(value);
}
