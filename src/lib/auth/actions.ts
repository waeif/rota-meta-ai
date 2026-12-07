"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SignInState = {
  error?: string;
  email?: string;
};

/** Yalnızca site içi göreli yollara yönlendirmeye izin verir (açık yönlendirme açığını önler). */
function safeRedirectPath(value: FormDataEntryValue | null) {
  const path = typeof value === "string" ? value : "";
  if (!path.startsWith("/") || path.startsWith("//") || path.startsWith("/\\"))
    return "/";
  return path;
}

function signInErrorMessage(
  code: string | undefined,
  status: number | undefined,
) {
  if (code === "invalid_credentials") return "E-posta veya şifre hatalı.";
  if (code === "email_not_confirmed")
    return "E-posta adresiniz henüz doğrulanmamış.";
  if (code === "user_banned")
    return "Hesabınız devre dışı bırakılmış. Kulüp yöneticinizle iletişime geçin.";
  if (status === 429)
    return "Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin.";
  return "Giriş yapılamadı. Lütfen tekrar deneyin.";
}

export async function signIn(
  _previous: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) {
    return { error: "E-posta ve şifre alanları zorunludur.", email };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: signInErrorMessage(error.code, error.status), email };
  }

  // Panelden geçici şifreyle açılan hesap önce kendi şifresini belirlesin.
  if (data.user?.user_metadata?.must_change_password === true)
    redirect("/profil");
  redirect(safeRedirectPath(formData.get("sonraki")));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/giris");
}
