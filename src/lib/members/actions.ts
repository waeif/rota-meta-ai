"use server";

import { randomInt } from "node:crypto";
import { refresh } from "next/cache";
import { createClient as createStatelessClient } from "@supabase/supabase-js";
import { hasPermission, requireMember } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { supabasePublishableKey, supabaseUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import {
  isAssignableRole,
  NAME_LIMIT,
  PASSWORD_MIN_LENGTH,
  type AssignableRole,
} from "./types";

export type MemberActionResult =
  { ok: true; message?: string } | { ok: false; error: string };

export type CreateMemberResult =
  | { ok: true; email: string; temporaryPassword: string; warning?: string }
  | { ok: false; error: string };

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Karıştırılabilecek karakterler (0/O, 1/l/I) yok.
const PASSWORD_ALPHABET =
  "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";

function temporaryPassword() {
  const groups = Array.from({ length: 3 }, () =>
    Array.from(
      { length: 4 },
      () => PASSWORD_ALPHABET[randomInt(PASSWORD_ALPHABET.length)],
    ).join(""),
  );
  return groups.join("-");
}

/** Veritabanı fonksiyonlarının kendi Türkçe hata mesajlarını gösterir, diğerlerini genel mesaja çevirir. */
function rpcError(
  error: { code?: string; message?: string },
  fallback: string,
) {
  if (error.code === "42501" || error.code === "P0002")
    return error.message || fallback;
  if (error.code === "PGRST202" || error.code === "42883") {
    return "Kullanıcı yönetimi henüz kurulmamış. 20261207000400_member_management.sql dosyasını Supabase'de çalıştır.";
  }
  return fallback;
}

/**
 * Ana Admin geçici şifreyle yeni üye açar.
 * Supabase'de hesap açmak yalnızca servis anahtarıyla mümkün olduğu için, kullanıcı onayıyla
 * servis anahtarı YALNIZCA `createUser` çağrısında kullanılır. Rol ataması ve denetim kaydı
 * oturumdaki Ana Admin'in yetkisiyle (RLS) yapılır.
 */
export async function createMember(input: {
  email: string;
  fullName: string;
  role: string;
}): Promise<CreateMemberResult> {
  if (!(await hasPermission("users.manage")))
    return { ok: false, error: "Üye eklemeyi yalnızca Ana Admin yapabilir." };

  const email = String(input.email ?? "")
    .trim()
    .toLowerCase();
  const fullName = String(input.fullName ?? "")
    .trim()
    .replace(/\s+/g, " ");
  const role: AssignableRole | null = isAssignableRole(input.role)
    ? input.role
    : null;

  if (!EMAIL_PATTERN.test(email) || email.length > 254)
    return { ok: false, error: "Geçerli bir e-posta adresi gir." };
  if (!fullName) return { ok: false, error: "Ad soyad gerekli." };
  if (fullName.length > NAME_LIMIT)
    return {
      ok: false,
      error: `Ad soyad en fazla ${NAME_LIMIT} karakter olabilir.`,
    };
  if (!role) return { ok: false, error: "Geçerli bir rol seç." };

  const password = temporaryPassword();
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, must_change_password: true },
  });
  if (error || !data.user) {
    if (error?.code === "email_exists" || error?.status === 422) {
      return {
        ok: false,
        error: "Bu e-posta ile açılmış bir hesap zaten var.",
      };
    }
    console.error(
      "[kullanıcılar] Hesap açılamadı:",
      error?.code ?? error?.status ?? "bilinmiyor",
    );
    return { ok: false, error: "Hesap açılamadı. Tekrar dene." };
  }

  const supabase = await createClient();
  const { error: finalizeError } = await supabase.rpc("finalize_new_member", {
    p_user: data.user.id,
    p_role: role,
  });
  refresh();

  if (finalizeError) {
    return {
      ok: true,
      email,
      temporaryPassword: password,
      warning: `Hesap açıldı ama rol atanamadı; üye şimdilik Görüntüleyici. Rolü listeden değiştir. (${rpcError(finalizeError, "Bilinmeyen hata")})`,
    };
  }
  return { ok: true, email, temporaryPassword: password };
}

export async function changeMemberRole(
  userId: string,
  role: string,
): Promise<MemberActionResult> {
  if (!(await hasPermission("users.manage")))
    return { ok: false, error: "Rolleri yalnızca Ana Admin değiştirebilir." };
  if (!UUID_PATTERN.test(userId))
    return { ok: false, error: "Geçersiz kullanıcı." };
  if (!isAssignableRole(role))
    return { ok: false, error: "Geçerli bir rol seç." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_member_role", {
    p_user: userId,
    p_role: role,
  });
  if (error)
    return {
      ok: false,
      error: rpcError(error, "Rol değiştirilemedi. Tekrar dene."),
    };
  refresh();
  return { ok: true };
}

export async function setMemberActive(
  userId: string,
  active: boolean,
): Promise<MemberActionResult> {
  if (!(await hasPermission("users.manage")))
    return { ok: false, error: "Üyeleri yalnızca Ana Admin yönetebilir." };
  if (!UUID_PATTERN.test(userId))
    return { ok: false, error: "Geçersiz kullanıcı." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_member_active", {
    p_user: userId,
    p_active: active === true,
  });
  if (error)
    return {
      ok: false,
      error: rpcError(error, "Durum değiştirilemedi. Tekrar dene."),
    };
  refresh();
  return { ok: true };
}

/** Üye kendi adını değiştirir (RLS yalnızca kendi satırına ve ad alanına izin verir). */
export async function updateOwnName(
  fullName: string,
): Promise<MemberActionResult> {
  const member = await requireMember();
  const name = String(fullName ?? "")
    .trim()
    .replace(/\s+/g, " ");
  if (!name) return { ok: false, error: "Ad soyad boş olamaz." };
  if (name.length > NAME_LIMIT)
    return {
      ok: false,
      error: `Ad soyad en fazla ${NAME_LIMIT} karakter olabilir.`,
    };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ full_name: name })
    .eq("id", member.id)
    .select("id")
    .maybeSingle();
  if (error || !data)
    return { ok: false, error: "Ad kaydedilemedi. Tekrar dene." };
  refresh();
  return { ok: true, message: "Adın kaydedildi." };
}

/** Üye mevcut şifresini doğrulayıp yeni şifre belirler; geçici şifre uyarısı da kalkar. */
export async function changeOwnPassword(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<MemberActionResult> {
  const member = await requireMember();
  const current = String(input.currentPassword ?? "");
  const next = String(input.newPassword ?? "");

  if (!current) return { ok: false, error: "Mevcut şifreni gir." };
  if (next.length < PASSWORD_MIN_LENGTH) {
    return {
      ok: false,
      error: `Yeni şifre en az ${PASSWORD_MIN_LENGTH} karakter olmalı.`,
    };
  }
  if (next.length > 72)
    return { ok: false, error: "Yeni şifre en fazla 72 karakter olabilir." };
  if (next !== String(input.confirmPassword ?? ""))
    return { ok: false, error: "Yeni şifreler birbirini tutmuyor." };
  if (next === current)
    return { ok: false, error: "Yeni şifre mevcut şifreden farklı olmalı." };

  // Mevcut şifreyi çerezlere dokunmayan ayrı bir istemciyle doğrula.
  const verifier = createStatelessClient(
    supabaseUrl(),
    supabasePublishableKey(),
    {
      auth: { persistSession: false, autoRefreshToken: false },
    },
  );
  const { error: verifyError } = await verifier.auth.signInWithPassword({
    email: member.email,
    password: current,
  });
  if (verifyError) {
    if (verifyError.status === 429)
      return {
        ok: false,
        error: "Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar dene.",
      };
    return { ok: false, error: "Mevcut şifre hatalı." };
  }
  await verifier.auth.signOut({ scope: "local" });

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    password: next,
    data: { must_change_password: false },
  });
  if (error) {
    if (error.code === "weak_password")
      return {
        ok: false,
        error: "Şifre çok zayıf. Harf, rakam ve işaret karıştır.",
      };
    if (error.code === "same_password")
      return { ok: false, error: "Yeni şifre mevcut şifreden farklı olmalı." };
    return { ok: false, error: "Şifre değiştirilemedi. Tekrar dene." };
  }
  // Oturum belirtecindeki "şifreyi değiştir" işaretinin güncellenmesi için.
  await supabase.auth.refreshSession();
  refresh();
  return { ok: true, message: "Şifren değiştirildi." };
}
