/**
 * Instagram'ın resmî paylaşım API'si (Instagram API with Instagram Login, graph.instagram.com).
 * Yalnızca sunucuda çalışır. Erişim anahtarı `.env.local` içindeki `INSTAGRAM_ACCESS_TOKEN`
 * değişkeninden okunur; tarayıcıya gönderilmez ve loglanmaz.
 *
 * Paylaşım adımları: görsel kapsayıcıları → (carousel ise) carousel kapsayıcısı → hazır olmasını bekle
 * → yayınla → bağlantı ve açıklamayı geri okuyup doğrula.
 */

if (typeof window !== "undefined") {
  throw new Error("Instagram istemcisi tarayıcıda kullanılamaz.");
}

/**
 * İki kurulum desteklenir:
 * - "Instagram girişi" anahtarı (IG… ile başlar): graph.instagram.com, hesap /me ile bulunur.
 * - "Unified login" / Facebook anahtarı (EAA… ile başlar, sistem kullanıcısı anahtarı süresizdir):
 *   graph.facebook.com, hesap kimliği INSTAGRAM_USER_ID değişkeninden okunur.
 */
const INSTAGRAM_ORIGIN = "https://graph.instagram.com";
const FACEBOOK_ORIGIN = "https://graph.facebook.com";
const DEFAULT_VERSION = "v23.0";
const TIMEOUT_MS = 30_000;
const POLL_INTERVAL_MS = 2_000;
const POLL_LIMIT_MS = 90_000;

/** Kullanıcıya gösterilebilecek, Türkçe mesajlı hata. */
export class InstagramError extends Error {}

function token() {
  const value = process.env.INSTAGRAM_ACCESS_TOKEN?.trim();
  if (!value) {
    throw new InstagramError(
      "Instagram bağlı değil. .env.local dosyasına INSTAGRAM_ACCESS_TOKEN ekleyip sunucuyu yeniden başlat.",
    );
  }
  return value;
}

export function instagramConfigured() {
  return Boolean(process.env.INSTAGRAM_ACCESS_TOKEN?.trim());
}

function configuredUserId() {
  const value = process.env.INSTAGRAM_USER_ID?.trim() ?? "";
  return /^[0-9]{5,40}$/.test(value) ? value : null;
}

function usesFacebookGraph() {
  return Boolean(configuredUserId()) || /^EAA/.test(process.env.INSTAGRAM_ACCESS_TOKEN?.trim() ?? "");
}

function version() {
  const configured = process.env.INSTAGRAM_API_VERSION?.trim();
  return configured && /^v\d{2}\.\d$/.test(configured) ? configured : DEFAULT_VERSION;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Instagram hata kodlarını anlaşılır Türkçe mesajlara çevirir. */
function apiError(status: number, body: unknown) {
  const error = isRecord(body) && isRecord(body.error) ? body.error : {};
  const code = typeof error.code === "number" ? error.code : null;
  const subcode = typeof error.error_subcode === "number" ? error.error_subcode : null;
  const raw = typeof error.error_user_msg === "string" ? error.error_user_msg : error.message;
  const detail = typeof raw === "string" ? raw.replace(/\s+/g, " ").slice(0, 200) : "";

  if (code === 190 || status === 401) {
    return new InstagramError(
      "Instagram erişim anahtarı geçersiz veya süresi dolmuş. Meta panelinden yeni anahtar üretip .env.local'e yaz.",
    );
  }
  if (code === 10 || (code !== null && code >= 200 && code < 300) || status === 403) {
    return new InstagramError(
      "Anahtarın paylaşım izni yok. Anahtarı üretirken instagram_business_content_publish iznini verdiğinden emin ol.",
    );
  }
  if (subcode === 2207042)
    return new InstagramError("Instagram'ın 24 saatlik paylaşım sınırı doldu. Yarın tekrar dene.");
  if (code === 4 || code === 17 || code === 32 || code === 613 || status === 429) {
    return new InstagramError("Instagram kısa süreliğine istek sınırına ulaştı. Birkaç dakika sonra tekrar dene.");
  }
  if (subcode === 2207009 || subcode === 2207010) {
    return new InstagramError("Görsel oranı Instagram gönderisi için uygun değil (kare veya dikey olmalı).");
  }
  if (subcode === 2207026 || subcode === 2207052 || subcode === 2207004 || subcode === 2207003) {
    return new InstagramError("Instagram görseli indiremedi. Tekrar dene.");
  }
  return new InstagramError(`Instagram isteği reddetti${detail ? `: ${detail}` : "."}`);
}

async function call(method: "GET" | "POST", path: string, params: Record<string, string> = {}): Promise<unknown> {
  const origin = usesFacebookGraph() ? FACEBOOK_ORIGIN : INSTAGRAM_ORIGIN;
  const url = new URL(`${origin}/${version()}/${path}`);
  const init: RequestInit = {
    method,
    // Anahtar adreste değil başlıkta gider (sunucu ve proxy loglarına düşmesin).
    headers: { Authorization: `Bearer ${token()}`, Accept: "application/json" },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  };
  if (method === "GET") {
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  } else {
    init.headers = { ...init.headers, "Content-Type": "application/x-www-form-urlencoded" };
    init.body = new URLSearchParams(params).toString();
  }

  let response: Response;
  try {
    response = await fetch(url, init);
  } catch (error) {
    if (error instanceof InstagramError) throw error;
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new InstagramError("Instagram zamanında yanıt vermedi. Tekrar dene.");
    }
    throw new InstagramError("Instagram'a ulaşılamadı. İnternet bağlantını kontrol et.");
  }
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok || (isRecord(body) && isRecord(body.error))) throw apiError(response.status, body);
  return body;
}

function idOf(body: unknown, what: string) {
  if (isRecord(body) && typeof body.id === "string" && /^[0-9]+$/.test(body.id)) return body.id;
  throw new InstagramError(`Instagram ${what} için geçerli yanıt vermedi.`);
}

export type InstagramAccount = { id: string; username: string; accountType: string };

/** Anahtarın bağlı olduğu hesabı döner; bağlantı kontrolü için. */
export async function getAccount(): Promise<InstagramAccount> {
  const userId = configuredUserId();
  if (usesFacebookGraph()) {
    if (!userId) {
      throw new InstagramError(
        "Facebook (EAA…) anahtarı için .env.local'e INSTAGRAM_USER_ID (Instagram hesap kimliği) eklenmeli.",
      );
    }
    const body = await call("GET", userId, { fields: "id,username" });
    if (!isRecord(body) || body.id !== userId) throw new InstagramError("Instagram hesap bilgisi okunamadı.");
    return {
      id: userId,
      username: typeof body.username === "string" ? body.username : "",
      accountType: "BUSINESS",
    };
  }
  const body = await call("GET", "me", { fields: "user_id,username,account_type" });
  if (!isRecord(body)) throw new InstagramError("Instagram hesap bilgisi okunamadı.");
  const id = typeof body.user_id === "string" ? body.user_id : typeof body.id === "string" ? body.id : "";
  if (!/^[0-9]+$/.test(id)) throw new InstagramError("Instagram hesap bilgisi okunamadı.");
  return {
    id,
    username: typeof body.username === "string" ? body.username : "",
    accountType: typeof body.account_type === "string" ? body.account_type : "",
  };
}

async function waitUntilReady(containerId: string) {
  const started = Date.now();
  for (;;) {
    const body = await call("GET", containerId, { fields: "status_code,status" });
    const status = isRecord(body) && typeof body.status_code === "string" ? body.status_code : "";
    if (status === "FINISHED") return;
    if (status === "ERROR" || status === "EXPIRED") {
      const detail = isRecord(body) && typeof body.status === "string" ? ` (${body.status.slice(0, 120)})` : "";
      throw new InstagramError(`Instagram görseli işleyemedi${detail}. Tekrar dene.`);
    }
    if (Date.now() - started > POLL_LIMIT_MS) {
      throw new InstagramError("Instagram görselleri hazırlarken çok uzun sürdü. Biraz sonra tekrar dene.");
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
}

export type PublishedMedia = { id: string; permalink: string; caption: string };

/**
 * Görselleri Instagram'da paylaşır. `imageUrls`: Instagram'ın indirebileceği, herkese açık (kısa süreli imzalı)
 * JPEG bağlantıları. Tek görsel tekli gönderi, 2-10 görsel carousel olur.
 */
export async function publishImages(imageUrls: string[], caption: string): Promise<PublishedMedia> {
  if (imageUrls.length < 1 || imageUrls.length > 10) {
    throw new InstagramError("Instagram gönderisi 1 ile 10 arasında görsel içerebilir.");
  }
  const account = await getAccount();

  let creationId: string;
  if (imageUrls.length === 1) {
    creationId = idOf(await call("POST", `${account.id}/media`, { image_url: imageUrls[0], caption }), "görsel");
  } else {
    const children: string[] = [];
    for (const url of imageUrls) {
      children.push(
        idOf(await call("POST", `${account.id}/media`, { image_url: url, is_carousel_item: "true" }), "slayt"),
      );
    }
    for (const child of children) await waitUntilReady(child);
    creationId = idOf(
      await call("POST", `${account.id}/media`, { media_type: "CAROUSEL", children: children.join(","), caption }),
      "carousel",
    );
  }
  await waitUntilReady(creationId);

  const mediaId = idOf(await call("POST", `${account.id}/media_publish`, { creation_id: creationId }), "yayın");

  // Yayın gerçekleşti; doğrulama başarısız olsa bile gönderi Instagram'dadır.
  try {
    const media = await call("GET", mediaId, { fields: "permalink,caption" });
    return {
      id: mediaId,
      permalink: isRecord(media) && typeof media.permalink === "string" ? media.permalink : "",
      caption: isRecord(media) && typeof media.caption === "string" ? media.caption : "",
    };
  } catch {
    return { id: mediaId, permalink: "", caption: "" };
  }
}

export function instagramErrorMessage(error: unknown) {
  if (error instanceof InstagramError) return error.message;
  return "Instagram'da paylaşılamadı. Tekrar dene.";
}
