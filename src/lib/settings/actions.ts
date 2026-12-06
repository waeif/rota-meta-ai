"use server";

import { refresh } from "next/cache";
import { hasPermission } from "@/lib/auth/session";
import { parseHashtags } from "@/lib/posts/types";
import { createClient } from "@/lib/supabase/server";
import { AI_VOICE_LIMIT, EVALUATION_GUIDE_LIMIT } from "./types";

export type SettingsInput = {
  aiVoice: string;
  aiEvaluationGuide: string;
  recommendedScore: number;
  autoEvaluate: boolean;
  defaultHashtags: string[];
};

export type SettingsResult = { error?: string; message?: string };

function clean(value: unknown, max: number) {
  return String(value ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .trim()
    .slice(0, max);
}

/** Yapay zekâ ve içerik ayarlarını kaydeder; yalnızca Ana Admin ve Admin. */
export async function updateClubSettings(input: SettingsInput): Promise<SettingsResult> {
  if (!(await hasPermission("settings.manage"))) return { error: "Ayarları değiştirmek için Admin yetkisi gerekir." };

  const score = Math.round(Number(input.recommendedScore));
  if (!Number.isFinite(score) || score < 1 || score > 10) return { error: "Öneri eşiği 1 ile 10 arasında olmalı." };
  const hashtags = parseHashtags((Array.isArray(input.defaultHashtags) ? input.defaultHashtags : []).join(" "));
  if (hashtags.length > 30) return { error: "En fazla 30 varsayılan hashtag olabilir." };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_settings")
    .update({
      ai_voice: clean(input.aiVoice, AI_VOICE_LIMIT),
      ai_evaluation_guide: clean(input.aiEvaluationGuide, EVALUATION_GUIDE_LIMIT),
      recommended_score: score,
      auto_evaluate: input.autoEvaluate === true,
      default_hashtags: hashtags,
    })
    .eq("id", 1)
    .select("id")
    .maybeSingle();
  if (error?.code === "42P01") return { error: "Ayar tablosu henüz kurulmadı. Veritabanı güncellemesini çalıştır." };
  if (error) return { error: error.code === "42501" ? "Bu işlem için yetkin yok." : "Ayarlar kaydedilemedi. Tekrar dene." };
  if (!data) return { error: "Ayar kaydı bulunamadı. Veritabanı güncellemesini çalıştır." };

  refresh();
  return { message: "Ayarlar kaydedildi." };
}
