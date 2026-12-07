/**
 * Google Gemini (ücretsiz katman) sağlayıcısı. Anahtar `GEMINI_API_KEY`, model isteğe bağlı `GEMINI_MODEL`.
 * Varsayılan model emekliye ayrıldıysa anahtarın erişebildiği güncel model otomatik bulunur.
 */

import { AiError, httpsRequest, isRecord, technicalDetail, type GenerateOptions } from "./http";

const API_ORIGIN = "https://generativelanguage.googleapis.com";
const DEFAULT_MODEL = "gemini-2.5-flash";
/** Yeni modeller yanıt vermeden önce uzun süre "düşünebiliyor"; kısa metin işleri için sınırlanır. */
const THINKING_BUDGET = 1024;
const MODEL_PATTERN = /^[a-z0-9][a-z0-9.-]{1,60}$/;

export function geminiConfigured() {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function apiKey() {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) throw new AiError("Gemini anahtarı tanımlı değil.");
  return key;
}

/** Yapılandırılan model yoksa listeden bulunan model; sunucu açık kaldıkça hatırlanır. */
let discoveredModel: string | null = null;
let availableModels: string[] = [];
let discoveryNote = "";
/** Model düşünme ayarını tanımıyorsa bir kez öğrenilir ve sonraki isteklerde gönderilmez. */
let thinkingUnsupported = false;

function configuredModel() {
  const configured = process.env.GEMINI_MODEL?.trim().toLowerCase();
  return configured && MODEL_PATTERN.test(configured) ? configured : null;
}

function modelName() {
  return configuredModel() ?? discoveredModel ?? DEFAULT_MODEL;
}

function versionOf(name: string) {
  const match = name.match(/gemini-(\d+)(?:\.(\d+))?/);
  return match ? Number(match[1]) * 100 + Number(match[2] ?? 0) : 0;
}

function modelRank(name: string) {
  // Küçük sayı daha iyi: kararlı flash < preview flash < lite < diğerleri.
  const flash = name.includes("flash");
  const preview = /(preview|exp)/.test(name);
  const lite = name.includes("lite");
  return (flash ? 0 : 4) + (preview ? 1 : 0) + (lite ? 2 : 0);
}

function request(method: "GET" | "POST", path: string, key: string, body?: string, timeoutMs?: number) {
  return httpsRequest({ origin: API_ORIGIN, method, path, headers: { "x-goog-api-key": key }, body, timeoutMs });
}

/** Anahtarın erişebildiği, metin üreten en uygun ve en güncel Gemini modelini seçer. */
async function discoverModel(key: string) {
  const names: string[] = [];
  let pageToken = "";
  discoveryNote = "";
  for (let page = 0; page < 5; page++) {
    const query = new URLSearchParams({ pageSize: "100", ...(pageToken ? { pageToken } : {}) });
    const response = await request("GET", `/v1beta/models?${query.toString()}`, key, undefined, 15_000);
    if (response.status !== 200) {
      discoveryNote = ` Model listesi alınamadı (HTTP ${response.status}).`;
      break;
    }
    const data = JSON.parse(response.text) as unknown;
    const models = isRecord(data) && Array.isArray(data.models) ? data.models : [];
    for (const model of models) {
      if (!isRecord(model) || typeof model.name !== "string") continue;
      const methods = Array.isArray(model.supportedGenerationMethods) ? model.supportedGenerationMethods : [];
      if (!methods.includes("generateContent")) continue;
      const name = model.name.replace(/^models\//, "").toLowerCase();
      if (!MODEL_PATTERN.test(name) || !name.startsWith("gemini")) continue;
      if (/(image|tts|audio|live|embedding|robotics|computer-use|native)/.test(name)) continue;
      names.push(name);
    }
    pageToken = isRecord(data) && typeof data.nextPageToken === "string" ? data.nextPageToken : "";
    if (!pageToken) break;
  }

  if (names.length === 0 && !discoveryNote) discoveryNote = " Anahtarın erişebildiği uygun bir model bulunamadı.";
  names.sort((a, b) => modelRank(a) - modelRank(b) || versionOf(b) - versionOf(a) || a.length - b.length);
  availableModels = names.slice(0, 6);
  return names[0] ?? null;
}

function statusError(status: number, detail: string) {
  if (status === 429) return new AiError("Gemini'nin ücretsiz kullanım sınırı doldu. Birkaç dakika sonra tekrar dene.", true);
  if (status === 404) {
    const hint = availableModels.length > 0 ? ` Erişilebilen modeller: ${availableModels.join(", ")}.` : discoveryNote;
    return new AiError(`Gemini "${modelName()}" modeli bulunamadı. .env.local içinde GEMINI_MODEL ile güncel bir model adı ver.${hint}`, true);
  }
  if (status === 400 && /api key/i.test(detail)) return new AiError("Gemini anahtarı geçersiz. .env.local içindeki GEMINI_API_KEY değerini kontrol et.", true);
  if (status === 401 || status === 403) return new AiError("Gemini anahtarının bu modele erişim izni yok.", true);
  if (status === 400) return new AiError("Yapay zekâ isteği kabul etmedi. Metni kısaltıp tekrar dene.");
  return new AiError("Gemini şu an yanıt vermiyor. Biraz sonra tekrar dene.", true);
}

function sendToModel(key: string, model: string, options: Required<GenerateOptions>) {
  const generationConfig = {
    temperature: options.temperature,
    maxOutputTokens: options.maxOutputTokens,
    ...(options.json ? { responseMimeType: "application/json" } : {}),
    ...(thinkingUnsupported ? {} : { thinkingConfig: { thinkingBudget: THINKING_BUDGET } }),
  };
  const body = JSON.stringify({
    systemInstruction: { parts: [{ text: options.system }] },
    contents: [{ role: "user", parts: [{ text: options.prompt }] }],
    generationConfig,
  });
  return request("POST", `/v1beta/models/${model}:generateContent`, key, body);
}

async function callModel(key: string, model: string, options: Required<GenerateOptions>) {
  const started = Date.now();
  try {
    let response = await sendToModel(key, model, options);
    if (response.status === 400 && !thinkingUnsupported && /thinking/i.test(response.text)) {
      thinkingUnsupported = true;
      response = await sendToModel(key, model, options);
    }
    console.info(`[yapay zekâ] Gemini ${model} → HTTP ${response.status}, ${Math.round((Date.now() - started) / 1000)} sn`);
    return response;
  } catch (error) {
    if (error instanceof AiError && error.message.includes("zamanında")) {
      console.error(`[yapay zekâ] Gemini ${model} zaman aşımı (${Math.round((Date.now() - started) / 1000)} sn)`);
      throw new AiError(`Gemini zamanında yanıt vermedi (model: ${model}). Tekrar dene.`, true);
    }
    throw error;
  }
}

/** Gemini'ye tek bir istek atar ve yanıtın düz metnini döner. */
export async function geminiText(options: Required<GenerateOptions>) {
  const key = apiKey();
  let response = await callModel(key, modelName(), options);

  if (response.status === 404 && !configuredModel()) {
    const found = await discoverModel(key).catch((error: unknown) => {
      discoveryNote = ` Model listesi alınamadı (${technicalDetail(error)}).`;
      return null;
    });
    if (!found || found === modelName()) throw statusError(404, "");
    discoveredModel = found;
    response = await callModel(key, found, options);
  }

  // JSON modu bu modelde desteklenmiyorsa bir kez normal istek at.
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

  if (isRecord(data) && isRecord(data.promptFeedback) && data.promptFeedback.blockReason) {
    throw new AiError("Yapay zekâ bu içeriği güvenlik nedeniyle işlemedi.");
  }
  const candidate = isRecord(data) && Array.isArray(data.candidates) ? data.candidates[0] : null;
  if (!isRecord(candidate)) throw new AiError("Yapay zekâ boş yanıt döndü. Tekrar dene.", true);
  if (candidate.finishReason === "SAFETY") throw new AiError("Yapay zekâ bu içeriği güvenlik nedeniyle işlemedi.");

  const parts = isRecord(candidate.content) && Array.isArray(candidate.content.parts) ? candidate.content.parts : [];
  const text = parts
    .flatMap((part) => (isRecord(part) && typeof part.text === "string" && part.thought !== true ? [part.text] : []))
    .join("")
    .trim();
  if (!text) throw new AiError("Yapay zekâ boş yanıt döndü. Tekrar dene.", true);
  return text;
}
