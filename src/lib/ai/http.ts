/**
 * Yapay zekâ sağlayıcıları için ortak sunucu tarafı HTTP katmanı ve hata türleri.
 * Yeni paket kullanılmaz; Node'un yerleşik `https` modülüyle gidilir. Anahtarlar hiçbir zaman loglanmaz.
 */

import https from "node:https";

const MAX_RESPONSE_BYTES = 512 * 1024;
export const AI_TIMEOUT_MS = 90_000;

if (typeof window !== "undefined") {
  throw new Error("Yapay zekâ istemcisi tarayıcıda kullanılamaz.");
}

/** Kullanıcıya gösterilebilecek, Türkçe mesajlı hata. */
export class AiError extends Error {
  /** Kota, erişim veya geçici kesinti gibi durumlarda yedek sağlayıcı denenebilir. */
  readonly retryable: boolean;
  constructor(message: string, retryable = false) {
    super(message);
    this.retryable = retryable;
  }
}

export type GenerateOptions = {
  system: string;
  prompt: string;
  temperature?: number;
  maxOutputTokens?: number;
  /** Sağlayıcıdan yalnızca JSON nesnesi döndürmesini ister (desteklemiyorsa normal istek atılır). */
  json?: boolean;
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Beklenmeyen hatanın kısa teknik özeti; anahtar veya istek gövdesi içermez. */
export function technicalDetail(error: unknown) {
  if (!(error instanceof Error)) return "bilinmeyen hata";
  const cause = error.cause instanceof Error ? error.cause : null;
  const code = cause && "code" in cause && typeof cause.code === "string" ? cause.code : "";
  const detail = [error.name, error.message, cause?.message, code].filter(Boolean).join(" / ");
  return detail
    .replace(/key=[^&\s]+/gi, "key=***")
    .replace(/Bearer\s+\S+/gi, "Bearer ***")
    .slice(0, 200);
}

export function aiErrorMessage(error: unknown) {
  if (error instanceof AiError) return error.message;
  const detail = technicalDetail(error);
  console.error(`[yapay zekâ] Beklenmeyen hata: ${detail}`);
  return `Yapay zekâya ulaşılamadı. Biraz sonra tekrar dene. (Teknik ayrıntı: ${detail})`;
}

export type HttpResult = { status: number; text: string };

/**
 * TLS oturumu yeniden kullanılmaz. Bazı ağlarda (DPI araçları, ara kutular) TLS 1.3 el sıkışmasında
 * sunucunun oturum kimliği bozuluyor ("invalid session id"); böyle bir hata görülünce TLS 1.2'ye geçilir ve hatırlanır.
 */
const agent = new https.Agent({ keepAlive: false, maxCachedSessions: 0 });
const tls12Agent = new https.Agent({ keepAlive: false, maxCachedSessions: 0, maxVersion: "TLSv1.2" });
let preferTls12 = false;
const TLS_HANDSHAKE = /invalid session id|EPROTO|ERR_SSL|wrong version number|handshake/i;
const RETRYABLE = /ECONNRESET|ETIMEDOUT|EPIPE|ERR_SSL|EPROTO|EAI_AGAIN|socket hang up/i;

type RequestInput = {
  origin: string;
  method: "GET" | "POST";
  path: string;
  headers: Record<string, string>;
  body?: string;
  timeoutMs?: number;
};

function requestOnce(input: RequestInput, useTls12: boolean) {
  return new Promise<HttpResult>((resolve, reject) => {
    const request = https.request(
      `${input.origin}${input.path}`,
      {
        method: input.method,
        agent: useTls12 ? tls12Agent : agent,
        headers: {
          ...input.headers,
          ...(input.body
            ? { "Content-Type": "application/json", "Content-Length": String(Buffer.byteLength(input.body)) }
            : {}),
        },
      },
      (response) => {
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.byteLength;
          if (size > MAX_RESPONSE_BYTES) {
            request.destroy(new AiError("Yapay zekâ yanıtı beklenenden uzun."));
            return;
          }
          chunks.push(chunk);
        });
        response.on("end", () => resolve({ status: response.statusCode ?? 0, text: Buffer.concat(chunks).toString("utf8") }));
        response.on("error", reject);
      },
    );
    request.setTimeout(input.timeoutMs ?? AI_TIMEOUT_MS, () =>
      request.destroy(new AiError("Yapay zekâ zamanında yanıt vermedi. Tekrar dene.", true)),
    );
    request.on("error", reject);
    if (input.body) request.write(input.body);
    request.end();
  });
}

/** Ağ kaynaklı geçici hatalarda en fazla üç kez dener. */
export async function httpsRequest(input: RequestInput) {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await requestOnce(input, preferTls12);
    } catch (error) {
      lastError = error;
      const code = error instanceof Error && "code" in error && typeof error.code === "string" ? error.code : "";
      const text = error instanceof Error ? `${error.message} ${code}` : "";
      if (error instanceof AiError || !RETRYABLE.test(text)) throw error;
      if (!preferTls12 && TLS_HANDSHAKE.test(text)) preferTls12 = true;
    }
  }
  throw new AiError(`Yapay zekâya bağlanılamadı (${technicalDetail(lastError)}).`, true);
}
