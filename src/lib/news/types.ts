import type { AiTopic } from "./ai-topics";
import type { NewsCategory } from "./categories";

export type NewsAiEvaluation = {
  score: number;
  relevant: boolean;
  topic: AiTopic;
  reason: string;
};

export type NewsItem = {
  id: string;
  title: string;
  summary: string;
  category: NewsCategory;
  source: string;
  sourceUrl: string;
  publishedAt: string;
  /** Yapay zekâ henüz değerlendirmediyse `null`. */
  ai?: NewsAiEvaluation | null;
};
