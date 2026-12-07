export const roles = ["ana_admin", "admin", "editor", "goruntuleyici"] as const;

export type Role = (typeof roles)[number];

export const roleLabels: Record<Role, string> = {
  ana_admin: "Ana Admin",
  admin: "Admin",
  editor: "Editör",
  goruntuleyici: "Görüntüleyici",
};

export function isRole(value: unknown): value is Role {
  return (
    typeof value === "string" && (roles as readonly string[]).includes(value)
  );
}

export type Permission =
  | "content.create"
  | "content.approve"
  | "news_sources.manage"
  | "news.manage"
  | "settings.manage"
  | "audit.view"
  | "users.manage";

const permissionRoles: Record<Permission, readonly Role[]> = {
  "content.create": ["ana_admin", "admin", "editor"],
  "content.approve": ["ana_admin", "admin", "editor"],
  "news_sources.manage": ["ana_admin"],
  "news.manage": ["ana_admin"],
  "settings.manage": ["ana_admin", "admin"],
  "audit.view": ["ana_admin", "admin"],
  "users.manage": ["ana_admin"],
};

export function can(role: Role, permission: Permission) {
  return permissionRoles[permission].includes(role);
}
