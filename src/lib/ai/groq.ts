/**
 * Groq (ücretsiz katman) sağlayıcısı. OpenAI uyumlu uç nokta; anahtar `GROQ_API_KEY`, model isteğe bağlı `GROQ_MODEL`.
 * Varsayılan model kaldırıldıysa anahtarın erişebildiği uygun model otomatik bulunur.
 */

import { AiError, httpsRequest, isRecord, technicalDetail, type GenerateOptions } from "./http";

const API_ORIGIN = "https://api.groq.com";
const DEFAULT_MODEL = "openai/gpt-oss-120b";
const MODEL_PATTERN = /^[a-z0-9][a-z0-9./_:-]{1,80}$/i;
/** Model tercih sırası: önce bilinen güçlü sohbet modelleri. */
const PREFERRED = [/gpt-oss-120b/, /llama-3\.3-70b/, /llama-4/, /qwen/, /gpt-oss-20b/, /llama/];

export function groqConfigured() {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

function apiKey() {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key) throw new AiError("Groq anahtarı tanımlı değil.");
  return key;
}

let discoveredModel: string | null = null;
let availableModels: string[] = [];
let discoveryNote = "";

function configuredModel() {
  const configured = process.env.GROQ_MODEL?.trim();
  return configured && MODEL_PATTERN.test(configured) ? configured : null;
}

function modelName() {
  return configuredModel() ?? discoveredModel ?? DEFAULT_MODEL;
}

function request(method: "GET" | "POST", path: string, key: string, body?: string, timeoutMs?: number) {
  return httpsRequest({
    origin: API_ORIGIN,
    method,
    path,
    headers: { Authorization: `Bearer ${key}` },
    body,
    timeoutMs,
  });
}

function rank(name: string) {
  const index = PREFERRED.findIndex((pattern) => pattern.test(name));
  return index === -1 ? PREFERRED.length : index;
}

async function discoverModel(key: string) {
  discoveryNote = "";
  const response = await request("GET", "/openai/v1/models", key, undefined, 15_000);
  if (response.status !== 200) {
    discoveryNote = ` Model listesi alınamadı (HTTP ${response.status}).`;
    return null;
  }
  const data = JSON.parse(response.text) as unknown;
  const models = isRecord(data) && Array.isArray(data.data) ? data.data : [];
  const names = models.flatMap((model) => {
    if (!isRecord(model) || typeof model.id !== "string" || model.active === false) return [];
    const id = model.id;
    if (!MODEL_PATTERN.test(id) || /(whisper|tts|guard|embed|vision|playai|orpheus|compound|safeguard)/i.test(id))
      return [];
    return [id];
  });
  names.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  availableModels = names.slice(0, 6);
  if (names.length === 0) discoveryNote = " Anahtarın erişebildiği uygun bir model bulunamadı.";
  return names[0] ?? null;
}

/** Groq'un sınır mesajından bekleme süresini ve sınır türünü okur ("try again in 7.5s", "tokens per minute"). */
function limitHint(detail: string) {
  const wait = detail.match(/try again in\s+(?:(\d+)m)?\s*([\d.]+)s/i);
  const seconds = wait ? Math.ceil(Number(wait[1] ?? 0) * 60 + Number(wait[2])) : null;
  const daily = /per day|\bTPD\b|\bRPD\b/i.test(detail);
  if (daily)
    return " Günlük ücretsiz sınır doldu; yarın tekrar dene veya .env.local'de GROQ_MODEL ile başka bir model seç.";
  return seconds ? ` Yaklaşık ${seconds} saniye sonra tekrar dene.` : " Birkaç dakika sonra tekrar dene.";
}

function statusError(status: number, detail: string) {
  if (status === 429) return new AiError(`Groq'un ücretsiz kullanım sınırı doldu.${limitHint(detail)}`, true);
  // Tek istek dakikalık token sınırından büyükse Groq 413 döner; yedek sağlayıcı denenebilir.
  if (status === 413 && /rate_limit|tokens per minute|TPM/i.test(detail)) {
    return new AiError("İstek Groq'un ücretsiz katmanı için fazla uzun. Biraz sonra tekrar dene.", true);
  }
  if (status === 401)
    return new AiError("Groq anahtarı geçersiz. .env.local içindeki GROQ_API_KEY değerini kontrol et.", true);
  if (status === 403) return new AiError("Groq anahtarının bu modele erişim izni yok.", true);
  if (status === 404 || /model_not_found|does not exist|decommissioned/i.test(detail)) {
    const hint = availableModels.length > 0 ? ` Erişilebilen modeller: ${availableModels.join(", ")}.` : discoveryNote;
    return new AiError(
      `Groq "${modelName()}" modeli bulunamadı. .env.local içinde GROQ_MODEL ile güncel bir model adı ver.${hint}`,
      true,
    );
  }
  if (status === 400 || status === 413)
    return new AiError("Yapay zekâ isteği kabul etmedi. Metni kısaltıp tekrar dene.");
  return new AiError("Groq şu an yanıt vermiyor. Biraz sonra tekrar dene.", true);
}

async function callModel(key: string, model: string, options: Required<GenerateOptions>) {
  const started = Date.now();
  const body = JSON.stringify({
    model,
    messages: [
      { role: "system", content: options.system },
      { role: "user", content: options.prompt },
    ],
    temperature: options.temperature,
    max_completion_tokens: options.maxOutputTokens,
    ...(options.json ? { response_format: { type: "json_object" } } : {}),
  });
  try {
    const response = await request("POST", "/openai/v1/chat/completions", key, body);
    console.info(
      `[yapay zekâ] Groq ${model} → HTTP ${response.status}, ${Math.round((Date.now() - started) / 1000)} sn`,
    );
    return response;
  } catch (error) {
    if (error instanceof AiError && error.message.includes("zamanında")) {
      throw new AiError(`Groq zamanında yanıt vermedi (model: ${model}). Tekrar dene.`, true);
    }
    throw error;
  }
}

function isMissingModel(status: number, text: string) {
  return status === 404 || (status === 400 && /model_not_found|does not exist|decommissioned/i.test(text));
}

/** Groq'a tek bir istek atar ve yanıtın düz metnini döner. */
export async function groqText(options: Required<GenerateOptions>) {
  const key = apiKey();
  let response = await callModel(key, modelName(), options);

  if (isMissingModel(response.status, response.text) && !configuredModel()) {
    const found = await discoverModel(key).catch((error: unknown) => {
      discoveryNote = ` Model listesi alınamadı (${technicalDetail(error)}).`;
      return null;
    });
    if (!found || found === modelName()) throw statusError(404, "");
    discoveredModel = found;
    response = await callModel(key, found, options);
  }

  // JSON modu bu modelde desteklenmiyorsa ya da model geçersiz JSON ürettiyse bir kez normal istek at.
  if (options.json && response.status === 400) {
    response = await callModel(key, modelName(), { ...options, json: false });
  }

  if (response.status < 200 || response.status >= 300) throw statusError(response.status, response.text.slice(0, 500));

  let data: unknown;
  try {
    data = JSON.parse(response.text);
  } catch {
    throw new AiError("Yapay zekâ yanıtı okunamadı.", true);
  }
  const choice = isRecord(data) && Array.isArray(data.choices) ? data.choices[0] : null;
  const message = isRecord(choice) && isRecord(choice.message) ? choice.message : null;
  const text = typeof message?.content === "string" ? message.content.trim() : "";
  if (!text) throw new AiError("Yapay zekâ boş yanıt döndü. Tekrar dene.", true);
  return text;
}
