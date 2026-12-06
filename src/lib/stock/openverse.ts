/**
 * Openverse (https://openverse.org) üzerinden Creative Commons lisanslı stok görsel arama.
 * Yalnızca sunucuda çalışır ve yalnızca sabit `api.openverse.org` adresine istek atar;
 * kullanıcıdan gelen hiçbir URL'ye gidilmez.
 */

const API_ORIGIN = "https://api.openverse.org";
const USER_AGENT = "RotaMetaAI/1.0 (stock images; Bartin Universitesi kariyer kulubu)";
const TIMEOUT_MS = 12_000;
const MAX_JSON_BYTES = 1024 * 1024;
const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_LIMIT = 100;
const IDENTIFIER_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const STOCK_PAGE_SIZE = 20;
/** Anonim erişimde Openverse bir aramanın yalnızca ilk 240 sonucunu verir. */
export const STOCK_MAX_PAGE = 12;

/** Slaytı kırpıp üstüne yazı yazdığımız için yalnızca ticari kullanıma ve değiştirmeye izin veren lisanslar. */
const allowedLicenses = new Set(["cc0", "pdm", "by", "by-sa"]);

export type StockImage = {
  id: string;
  title: string;
  creator: string;
  license: string;
  thumbnail: string;
  width: number | null;
  height: number | null;
};

export type StockSearchResult = {
  images: StockImage[];
  hasMore: boolean;
};

/** Kullanıcıya gösterilebilecek, Türkçe mesajlı hata. */
export class StockError extends Error {}

if (typeof window !== "undefined") {
  throw new Error("Openverse istemcisi tarayıcıda kullanılamaz.");
}

const searchCache = new Map<string, { at: number; value: StockSearchResult }>();

export function isStockIdentifier(value: unknown): value is string {
  return typeof value === "string" && IDENTIFIER_PATTERN.test(value);
}

function text(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  // Kontrol karakterlerini ve fazla boşluğu temizle.
  const cleaned = value.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  return cleaned.length <= max ? cleaned : `${cleaned.slice(0, max - 1).trimEnd()}…`;
}

function httpsUrl(value: unknown) {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString().slice(0, 300) : "";
  } catch {
    return "";
  }
}

function licenseLabel(license: string, version: string) {
  if (license === "cc0") return "CC0";
  if (license === "pdm") return "Kamu malı";
  const suffix = version ? ` ${version}` : "";
  return `CC ${license.toUpperCase()}${suffix}`;
}

function thumbnailUrl(id: string) {
  return `${API_ORIGIN}/v1/images/${id}/thumb/`;
}

function statusError(status: number) {
  if (status === 429) return new StockError("Openverse kısa süreliğine istek sınırına ulaştı. Birkaç dakika sonra tekrar dene.");
  if (status === 404) return new StockError("Bu görsel artık Openverse'te bulunmuyor.");
  return new StockError("Openverse şu an yanıt vermiyor. Biraz sonra tekrar dene.");
}

export function stockErrorMessage(error: unknown) {
  if (error instanceof StockError) return error.message;
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return "Openverse zamanında yanıt vermedi. Tekrar dene.";
  }
  return "Openverse'e ulaşılamadı. Bağlantını kontrol edip tekrar dene.";
}

async function request(path: string, accept: string) {
  const response = await fetch(`${API_ORIGIN}${path}`, {
    headers: { Accept: accept, "User-Agent": USER_AGENT },
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw statusError(response.status);
  }
  return response;
}

async function readLimited(response: Response, maxBytes: number) {
  const declared = Number(response.headers.get("content-length") ?? "0");
  if (declared > maxBytes) {
    await response.body?.cancel();
    return null;
  }
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array();

  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

async function requestJson(path: string): Promise<unknown> {
  const response = await request(path, "application/json");
  const bytes = await readLimited(response, MAX_JSON_BYTES);
  if (!bytes) throw new StockError("Openverse yanıtı beklenenden büyük.");
  try {
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    throw new StockError("Openverse yanıtı okunamadı.");
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toStockImage(value: unknown): StockImage | null {
  if (!isRecord(value) || !isStockIdentifier(value.id)) return null;
  const license = typeof value.license === "string" ? value.license.toLowerCase() : "";
  if (!allowedLicenses.has(license) || value.mature === true) return null;
  const version = text(value.license_version, 10);
  return {
    id: value.id.toLowerCase(),
    title: text(value.title, 120) || "Adsız görsel",
    creator: text(value.creator, 80) || "Bilinmeyen yaratıcı",
    license: licenseLabel(license, version),
    thumbnail: thumbnailUrl(value.id.toLowerCase()),
    width: typeof value.width === "number" ? value.width : null,
    height: typeof value.height === "number" ? value.height : null,
  };
}

export function normalizeStockQuery(input: unknown) {
  const query = text(input, 80);
  if (query.length < 2) throw new StockError("Aramak için en az 2 karakter yaz.");
  return query;
}

/** Görsel arar. Aynı arama 10 dakika boyunca önbellekten döner. */
export async function searchOpenverse(query: string, page: number): Promise<StockSearchResult> {
  const safePage = Math.min(STOCK_MAX_PAGE, Math.max(1, Math.trunc(page) || 1));
  const key = `${query.toLocaleLowerCase("tr-TR")}|${safePage}`;
  const cached = searchCache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.value;

  const params = new URLSearchParams({
    q: query,
    page: String(safePage),
    page_size: String(STOCK_PAGE_SIZE),
    license_type: "commercial,modification",
    mature: "false",
  });
  const data = await requestJson(`/v1/images/?${params.toString()}`);
  if (!isRecord(data) || !Array.isArray(data.results)) throw new StockError("Openverse yanıtı okunamadı.");

  const images = data.results.flatMap((item) => {
    const image = toStockImage(item);
    return image ? [image] : [];
  });
  const pageCount = typeof data.page_count === "number" ? data.page_count : safePage;
  const value = { images, hasMore: safePage < Math.min(pageCount, STOCK_MAX_PAGE) };

  if (searchCache.size >= CACHE_LIMIT) {
    const oldest = searchCache.keys().next().value;
    if (oldest !== undefined) searchCache.delete(oldest);
  }
  searchCache.set(key, { at: Date.now(), value });
  return value;
}

function attributionOf(detail: Record<string, unknown>, license: string) {
  const title = text(detail.title, 120);
  const creator = text(detail.creator, 80);
  const version = text(detail.license_version, 10);
  const label = licenseLabel(license, version);
  const licenseUrl = httpsUrl(detail.license_url).replace(/^https?:\/\//, "").replace(/\?.*$/, "");
  const source = text(detail.source, 40) || text(detail.provider, 40);

  const parts = [title ? `"${title}"` : "Görsel"];
  if (creator) parts.push(creator);
  const head = `Görsel: ${parts.join(" – ")}`;
  const licensePart = licenseUrl ? `${label} (${licenseUrl})` : label;
  const via = source ? `${source} / Openverse` : "Openverse";
  return text(`${head}, ${licensePart}, ${via}`, 300);
}

/**
 * Seçilen görselin lisansını Openverse'ten yeniden doğrular ve atıf metniyle döner.
 * Görselin kendisi tarayıcıda, yalnızca `api.openverse.org` önizleme adresinden indirilir.
 */
export async function loadOpenverseImage(id: string) {
  if (!isStockIdentifier(id)) throw new StockError("Geçersiz görsel.");
  const identifier = id.toLowerCase();

  const detail = await requestJson(`/v1/images/${identifier}/`);
  if (!isRecord(detail)) throw new StockError("Görsel bilgisi okunamadı.");
  const license = typeof detail.license === "string" ? detail.license.toLowerCase() : "";
  if (!allowedLicenses.has(license) || detail.mature === true) {
    throw new StockError("Bu görselin lisansı gönderide değiştirilerek kullanılmaya izin vermiyor.");
  }

  return {
    fullUrl: `${thumbnailUrl(identifier)}?full_size=true`,
    previewUrl: thumbnailUrl(identifier),
    credit: attributionOf(detail, license),
  };
}
