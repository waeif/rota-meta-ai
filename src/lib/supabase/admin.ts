import { createClient } from "@supabase/supabase-js";
import { supabaseSecretKey, supabaseUrl } from "./env";

/**
 * RLS'i atlayan sunucu istemcisi. Yalnızca kullanıcı girdisi almayan arka plan işlerinde
 * (haber çekme gibi) kullanılır; kullanıcı işlemlerinde her zaman `server.ts` istemcisini kullan.
 * Tek onaylı istisna: Ana Admin'in panelden üye açması (`auth.admin.createUser`), çünkü Supabase'de
 * hesap açmanın başka yolu yok. Orada da yetki önce sunucuda doğrulanır, rol ataması RLS ile yapılır.
 */
export function createAdminClient() {
  if (typeof window !== "undefined")
    throw new Error("Yönetici istemcisi tarayıcıda kullanılamaz.");

  return createClient(supabaseUrl(), supabaseSecretKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
