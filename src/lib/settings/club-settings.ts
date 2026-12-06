import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

import { defaultClubSettings, DEFAULT_RECOMMENDED_SCORE, type ClubSettings } from "./types";

export { defaultClubSettings, type ClubSettings };

type SettingsRow = {
  ai_voice: string;
  ai_evaluation_guide: string;
  recommended_score: number;
  auto_evaluate: boolean;
  default_hashtags: string[];
  updated_at: string;
};

const COLUMNS = "ai_voice, ai_evaluation_guide, recommended_score, auto_evaluate, default_hashtags, updated_at";

function toSettings(row: SettingsRow | null): ClubSettings {
  if (!row) return defaultClubSettings;
  return {
    aiVoice: row.ai_voice ?? "",
    aiEvaluationGuide: row.ai_evaluation_guide ?? "",
    recommendedScore: Math.min(10, Math.max(1, row.recommended_score ?? DEFAULT_RECOMMENDED_SCORE)),
    autoEvaluate: row.auto_evaluate !== false,
    defaultHashtags: Array.isArray(row.default_hashtags) ? row.default_hashtags : [],
    updatedAt: row.updated_at ?? null,
    stored: true,
  };
}

/** Oturumdaki üyenin yetkisiyle (RLS) ayarları okur; tablo yoksa varsayılanlar döner. */
export async function getClubSettings(): Promise<ClubSettings> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("club_settings").select(COLUMNS).eq("id", 1).maybeSingle<SettingsRow>();
  return error ? defaultClubSettings : toSettings(data);
}

/** Kullanıcı isteği olmayan arka plan işleri (haber değerlendirme) için; yalnızca okur. */
export async function getClubSettingsForBackground(): Promise<ClubSettings> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.from("club_settings").select(COLUMNS).eq("id", 1).maybeSingle<SettingsRow>();
  return error ? defaultClubSettings : toSettings(data);
}
