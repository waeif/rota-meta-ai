import type { Tone } from "@/components/ui/tone";

export const auditEntityTypes = [
  "post",
  "news",
  "source",
  "settings",
  "user",
] as const;
export type AuditEntityType = (typeof auditEntityTypes)[number];

export const auditEntityLabels: Record<AuditEntityType, string> = {
  post: "İçerik",
  news: "Haber",
  source: "Haber kaynağı",
  settings: "Ayarlar",
  user: "Kullanıcı",
};

export const auditActions = [
  "post.created",
  "post.submitted",
  "post.resubmitted",
  "post.approved",
  "post.rejected",
  "post.edited",
  "post.published",
  "post.deleted",
  "news.dismissed",
  "news.restored",
  "source.created",
  "source.updated",
  "source.enabled",
  "source.disabled",
  "source.deleted",
  "settings.updated",
  "user.created",
  "user.role_changed",
  "user.activated",
  "user.deactivated",
] as const;
export type AuditAction = (typeof auditActions)[number];

export const auditActionMeta: Record<
  AuditAction,
  { label: string; tone: Tone }
> = {
  "post.created": { label: "Taslak oluşturuldu", tone: "neutral" },
  "post.submitted": { label: "Onaya gönderildi", tone: "warning" },
  "post.resubmitted": { label: "Tekrar onaya alındı", tone: "warning" },
  "post.approved": { label: "Onaylandı", tone: "success" },
  "post.rejected": { label: "Reddedildi", tone: "danger" },
  "post.edited": { label: "Düzenlendi", tone: "info" },
  "post.published": { label: "Yayınlandı", tone: "success" },
  "post.deleted": { label: "Silindi", tone: "danger" },
  "news.dismissed": { label: "Haber gizlendi", tone: "neutral" },
  "news.restored": { label: "Haber geri alındı", tone: "info" },
  "source.created": { label: "Kaynak eklendi", tone: "success" },
  "source.updated": { label: "Kaynak düzenlendi", tone: "info" },
  "source.enabled": { label: "Kaynak açıldı", tone: "success" },
  "source.disabled": { label: "Kaynak kapatıldı", tone: "neutral" },
  "source.deleted": { label: "Kaynak silindi", tone: "danger" },
  "settings.updated": { label: "Ayarlar değişti", tone: "accent" },
  "user.created": { label: "Üye eklendi", tone: "success" },
  "user.role_changed": { label: "Rol değişti", tone: "accent" },
  "user.activated": { label: "Kullanıcı aktif edildi", tone: "success" },
  "user.deactivated": { label: "Kullanıcı pasif edildi", tone: "danger" },
};

export function isAuditAction(value: unknown): value is AuditAction {
  return (
    typeof value === "string" &&
    (auditActions as readonly string[]).includes(value)
  );
}

export function isAuditEntityType(value: unknown): value is AuditEntityType {
  return (
    typeof value === "string" &&
    (auditEntityTypes as readonly string[]).includes(value)
  );
}

export type AuditEntry = {
  id: number;
  createdAt: string;
  actorId: string | null;
  actorName: string;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string | null;
  summary: string;
  details: Record<string, unknown>;
};

export const AUDIT_PAGE_SIZE = 50;
