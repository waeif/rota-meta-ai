"use server";

import { refresh } from "next/cache";
import { hasPermission, requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { evaluatePendingNews } from "./evaluate";
import { ingestNews } from "./ingest";

const NO_PERMISSION = "Bu işlem için Ana Admin yetkisi gerekir.";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type NewsActionResult = { error?: string; message?: string };

/** Haberi haber merkezinden kaldırır; aynı haber sonraki çekimlerde geri gelmez. */
export async function dismissNews(id: string): Promise<NewsActionResult> {
  if (!(await hasPermission("news.manage"))) return { error: NO_PERMISSION };
  if (!UUID_PATTERN.test(id)) return { error: "Geçersiz haber." };

  const member = await requireMember();
  const supabase = await createClient();
  const { error } = await supabase
    .from("news_items")
    .update({ dismissed_at: new Date().toISOString(), dismissed_by: member.id })
    .eq("id", id);
  if (error) return { error: "Haber silinemedi. Tekrar dene." };

  refresh();
  return {};
}

export async function fetchNewsNow(): Promise<NewsActionResult> {
  if (!(await hasPermission("news.manage"))) return { error: NO_PERMISSION };

  try {
    const result = await ingestNews();
    const evaluation = await evaluatePendingNews();
    refresh();
    if (result.sources === 0) return { message: "Aktif haber kaynağı yok." };

    const added = result.added > 0 ? `${result.added} yeni haber eklendi.` : "Yeni haber yok.";
    const failed = result.failed > 0 ? ` ${result.failed} kaynak okunamadı; ayrıntılar Haber Kaynakları sayfasında.` : "";
    const repeats = evaluation.duplicates ? ` ${evaluation.duplicates} tanesi daha önce verilmiş bir haberin tekrarı.` : "";
    const scored = evaluation.evaluated > 0 ? ` Yapay zekâ ${evaluation.evaluated} haberi puanladı.${repeats}` : "";
    const aiProblem = evaluation.error ? ` Yapay zekâ değerlendirmesi yapılamadı: ${evaluation.error}` : "";
    const aiOff = evaluation.disabled ? " Yapay zekâ puanlaması Ayarlar'dan kapalı." : "";
    return { message: added + failed + scored + aiProblem + aiOff };
  } catch {
    return { error: "Haberler çekilemedi. Tekrar dene." };
  }
}
