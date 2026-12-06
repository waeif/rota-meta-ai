/** Ayar sabitleri ve tipi; tarayıcıda çalışan bileşenler de kullanabilir (sunucu kodu içermez). */

export const AI_VOICE_LIMIT = 2000;
export const EVALUATION_GUIDE_LIMIT = 1500;
export const DEFAULT_RECOMMENDED_SCORE = 7;

export type ClubSettings = {
  aiVoice: string;
  aiEvaluationGuide: string;
  recommendedScore: number;
  autoEvaluate: boolean;
  defaultHashtags: string[];
  updatedAt: string | null;
  /** Veritabanı güncellemesi çalıştırılmadıysa false; sayfa varsayılanlarla çalışır. */
  stored: boolean;
};

export const defaultClubSettings: ClubSettings = {
  aiVoice: "",
  aiEvaluationGuide: "",
  recommendedScore: DEFAULT_RECOMMENDED_SCORE,
  autoEvaluate: true,
  defaultHashtags: ["#rotametakariyer"],
  updatedAt: null,
  stored: false,
};
