import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { can, isRole, type Permission, type Role } from "./roles";

export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  initials: string;
  /** Panelden geçici şifreyle açılan hesap, şifresini henüz değiştirmedi. */
  mustChangePassword: boolean;
};

export type Member = SessionUser & {
  role: Role;
  isActive: boolean;
};

function initialsOf(name: string) {
  const parts = name.split(/[\s._-]+/).filter(Boolean);
  const letters =
    parts.length > 1
      ? parts[0][0] + parts[parts.length - 1][0]
      : name.slice(0, 2);
  return letters.toLocaleUpperCase("tr-TR");
}

function toSessionUser(
  id: string,
  email: string,
  fullName: string,
  mustChangePassword = false,
): SessionUser {
  const displayName = fullName.trim() || email.split("@")[0] || "Kullanıcı";
  return {
    id,
    email,
    displayName,
    initials: initialsOf(displayName),
    mustChangePassword,
  };
}

/** Oturumdaki kullanıcıyı doğrulanmış JWT üzerinden okur; oturum yoksa `null` döner. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data) return null;

  const { sub, email = "", user_metadata: metadata } = data.claims;
  const fullName =
    typeof metadata?.full_name === "string" ? metadata.full_name : "";
  return toSessionUser(
    sub,
    email,
    fullName,
    metadata?.must_change_password === true,
  );
});

/**
 * Oturumdaki kullanıcının profilini ve rolünü veritabanından okur.
 * Oturum veya profil yoksa `null` döner; pasif kullanıcılar `isActive: false` ile döner.
 */
export const getMember = cache(async (): Promise<Member | null> => {
  const user = await getSessionUser();
  if (!user) return null;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("email, full_name, role, is_active")
    .eq("id", user.id)
    .maybeSingle();
  if (error || !data || !isRole(data.role)) return null;

  const email =
    typeof data.email === "string" && data.email ? data.email : user.email;
  const fullName = typeof data.full_name === "string" ? data.full_name : "";
  const profileUser = fullName.trim()
    ? toSessionUser(user.id, email, fullName, user.mustChangePassword)
    : { ...user, email };

  return { ...profileUser, role: data.role, isActive: data.is_active === true };
});

/** Panel erişimi gereken sunucu kodunda kullanılır; yalnızca aktif üyeleri geçirir. */
export async function requireMember() {
  const user = await getSessionUser();
  if (!user) redirect("/giris");

  const member = await getMember();
  if (!member || !member.isActive) redirect("/erisim-yok");
  return member;
}

/** Aktif üyenin oturumdaki rolüyle verilen yetkiye sahip olup olmadığını döner. */
export async function hasPermission(permission: Permission) {
  const member = await requireMember();
  return can(member.role, permission);
}
