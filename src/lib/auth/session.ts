import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SessionUser = {
  id: string;
  email: string;
  displayName: string;
  initials: string;
};

function initialsOf(name: string) {
  const parts = name.split(/[\s._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.slice(0, 2);
  return letters.toLocaleUpperCase("tr-TR");
}

/** Oturumdaki kullanıcıyı doğrulanmış JWT üzerinden okur; oturum yoksa `null` döner. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data) return null;

  const { sub, email = "", user_metadata: metadata } = data.claims;
  const fullName = typeof metadata?.full_name === "string" ? metadata.full_name.trim() : "";
  const displayName = fullName || email.split("@")[0] || "Kullanıcı";

  return { id: sub, email, displayName, initials: initialsOf(displayName) };
});

/** Oturum zorunlu olan sunucu kodunda kullanılır; oturum yoksa giriş sayfasına yönlendirir. */
export async function requireSessionUser() {
  const user = await getSessionUser();
  if (!user) redirect("/giris");
  return user;
}
