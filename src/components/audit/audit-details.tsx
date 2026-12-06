import { isRole, roleLabels } from "@/lib/auth/roles";
import { formatDate } from "@/lib/format";
import { isNewsCategory, newsCategoryLabels } from "@/lib/news/categories";
import {
  postSourceLabels,
  postStatuses,
  postStatusMeta,
  type PostStatus,
} from "@/lib/posts/types";
import type { AuditEntry } from "@/lib/audit/types";

type Line = { label: string; value: string };

function isPostStatus(value: unknown): value is PostStatus {
  return (
    typeof value === "string" &&
    (postStatuses as readonly string[]).includes(value)
  );
}

function text(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Açık" : "Kapalı";
  if (Array.isArray(value))
    return value.length ? value.map(text).join(", ") : "boş";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? value
      : `${formatDate(value, "date")} ${formatDate(value, "time")}`;
  }
  return String(value);
}

function status(value: unknown) {
  return isPostStatus(value) ? postStatusMeta[value].label : text(value);
}

function role(value: unknown) {
  return isRole(value) ? roleLabels[value] : text(value);
}

/** `[eski, yeni]` çiftini "eski → yeni" olarak yazar. */
function change(value: unknown, format: (item: unknown) => string = text) {
  if (Array.isArray(value) && value.length === 2)
    return `${format(value[0])} → ${format(value[1])}`;
  return format(value);
}

function linesFor(entry: AuditEntry): Line[] {
  const d = entry.details;
  const lines: Line[] = [];
  const has = (key: string) => key in d;

  if (entry.entityType === "post") {
    if (has("from") || has("to"))
      lines.push({
        label: "Durum",
        value: `${status(d.from)} → ${status(d.to)}`,
      });
    else if (has("status"))
      lines.push({ label: "Durum", value: status(d.status) });
    if (
      typeof d.source === "string" &&
      (d.source === "ai-haber" || d.source === "manuel")
    ) {
      lines.push({ label: "Kaynak", value: postSourceLabels[d.source] });
    }
    if (has("note")) lines.push({ label: "Red notu", value: text(d.note) });
    if (has("publish_at"))
      lines.push({ label: "Yayın zamanı", value: text(d.publish_at) });
    if (has("fields"))
      lines.push({ label: "Değişen alanlar", value: text(d.fields) });
    if (has("publish_at_to")) {
      lines.push({
        label: "Yayın zamanı",
        value: `${text(d.publish_at_from)} → ${text(d.publish_at_to)}`,
      });
    }
  } else if (entry.entityType === "news") {
    if (has("source")) lines.push({ label: "Kaynak", value: text(d.source) });
  } else if (entry.entityType === "source") {
    if (has("feed_url"))
      lines.push({ label: "RSS adresi", value: text(d.feed_url) });
    if (has("category")) {
      lines.push({
        label: "Kategori",
        value: isNewsCategory(d.category)
          ? newsCategoryLabels[d.category]
          : text(d.category),
      });
    }
    if (has("fields"))
      lines.push({ label: "Değişen alanlar", value: text(d.fields) });
  } else if (entry.entityType === "settings") {
    if (has("recommended_score"))
      lines.push({ label: "Öneri eşiği", value: change(d.recommended_score) });
    if (has("auto_evaluate"))
      lines.push({
        label: "Otomatik puanlama",
        value: change(d.auto_evaluate),
      });
    if (has("default_hashtags"))
      lines.push({
        label: "Varsayılan hashtag'ler",
        value: change(d.default_hashtags),
      });
    if (has("ai_voice_length")) {
      lines.push({
        label: "Üslup talimatları",
        value: `güncellendi (${text(d.ai_voice_length)} karakter)`,
      });
    }
    if (has("ai_evaluation_guide_length")) {
      lines.push({
        label: "Değerlendirme ölçütü",
        value: `güncellendi (${text(d.ai_evaluation_guide_length)} karakter)`,
      });
    }
  } else if (entry.entityType === "user") {
    if (has("from") || has("to"))
      lines.push({ label: "Rol", value: `${role(d.from)} → ${role(d.to)}` });
  }

  return lines;
}

export function AuditDetails({ entry }: { entry: AuditEntry }) {
  const lines = linesFor(entry);
  if (lines.length === 0) return null;

  return (
    <dl className="mt-2 grid gap-x-4 gap-y-1 rounded-lg bg-subtle px-3 py-2 text-xs sm:grid-cols-[auto_1fr]">
      {lines.map((line, index) => (
        <div key={`${line.label}-${index}`} className="contents">
          <dt className="font-medium text-muted">{line.label}</dt>
          <dd className="break-words text-ink">{line.value}</dd>
        </div>
      ))}
    </dl>
  );
}
