import type { Role } from "@/lib/auth/roles";

/** Panelden atanabilen roller; Ana Admin hiçbir zaman panelden atanmaz. */
export const assignableRoles = [
  "admin",
  "editor",
  "goruntuleyici",
] as const satisfies readonly Role[];
export type AssignableRole = (typeof assignableRoles)[number];

export function isAssignableRole(value: unknown): value is AssignableRole {
  return (
    typeof value === "string" &&
    (assignableRoles as readonly string[]).includes(value)
  );
}

export const roleDescriptions: Record<Role, string> = {
  ana_admin: "Her şeyi yönetir; panelden değiştirilemez.",
  admin: "İçerik onaylar, ayarları ve denetim kaydını yönetir.",
  editor: "İçerik hazırlar ve onaya gönderir.",
  goruntuleyici: "Paneli yalnızca görüntüler.",
};

export const PASSWORD_MIN_LENGTH = 10;
export const NAME_LIMIT = 100;

export type MemberRow = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
};
