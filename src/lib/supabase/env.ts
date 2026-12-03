function required(name: string, value: string | undefined) {
  if (!value) {
    throw new Error(`${name} tanımlı değil. Proje kökündeki .env.local dosyasını kontrol edin.`);
  }
  return value;
}

export function supabaseUrl() {
  return required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
}

export function supabasePublishableKey() {
  return required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}

/** Yalnızca sunucuda okunabilir; tarayıcı paketinde bu değer `undefined` olur. */
export function supabaseSecretKey() {
  return required("SUPABASE_SECRET_KEY", process.env.SUPABASE_SECRET_KEY);
}
