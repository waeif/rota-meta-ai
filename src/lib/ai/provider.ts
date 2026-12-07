/**
 * Yapay zekâ sağlayıcı seçimi. `.env.local` içinde hangi anahtar varsa o kullanılır:
 * önce Groq (`GROQ_API_KEY`), yoksa Gemini (`GEMINI_API_KEY`). İkisi de tanımlıysa ve
 * birincisi kota, erişim veya kesinti hatası verirse diğeri yedek olarak denenir.
 * İsteğe bağlı `AI_PROVIDER=gemini` ile sıra değiştirilebilir.
 */

import { geminiConfigured, geminiText } from "./gemini";
import { groqConfigured, groqText } from "./groq";
import { AiError, aiErrorMessage, isRecord, type GenerateOptions } from "./http";

export { AiError, aiErrorMessage };

/** Yanıt geldi ama beklenen JSON biçiminde değil (yeniden denemeye uygun). */
export class AiFormatError extends AiError {}

type Provider = {
  name: string;
  configured: () => boolean;
  text: (options: Required<GenerateOptions>) => Promise<string>;
};

const groq: Provider = { name: "Groq", configured: groqConfigured, text: groqText };
const gemini: Provider = { name: "Gemini", configured: geminiConfigured, text: geminiText };

function providers() {
  const order = process.env.AI_PROVIDER?.trim().toLowerCase() === "gemini" ? [gemini, groq] : [groq, gemini];
  return order.filter((provider) => provider.configured());
}

export function aiConfigured() {
  return providers().length > 0;
}

/** Seçili sağlayıcıya istek atar; geçici sorunlarda yedek sağlayıcıyı dener. */
export async function generateText({
  system,
  prompt,
  temperature = 0.7,
  maxOutputTokens = 4096,
  json = false,
}: GenerateOptions) {
  const available = providers();
  if (available.length === 0) {
    throw new AiError(
      "Yapay zekâ henüz ayarlanmadı. Yöneticinin .env.local dosyasına GROQ_API_KEY (veya GEMINI_API_KEY) eklemesi gerekiyor.",
    );
  }

  const options = { system, prompt, temperature, maxOutputTokens, json };
  const failures: { name: string; error: unknown }[] = [];
  for (const provider of available) {
    try {
      return await provider.text(options);
    } catch (error) {
      failures.push({ name: provider.name, error });
      const canFallBack = error instanceof AiError ? error.retryable : true;
      if (!canFallBack) throw error;
      console.error(`[yapay zekâ] ${provider.name} başarısız: ${aiErrorMessage(error)}`);
    }
  }
  if (failures.length > 1) {
    // Hepsi başarısız: kullanıcı yedeğin neden çalışmadığını da görsün.
    const [first, ...rest] = failures;
    const others = rest.map((item) => `Yedek ${item.name}: ${aiErrorMessage(item.error)}`).join(" ");
    throw new AiError(`${aiErrorMessage(first.error)} ${others}`, true);
  }
  throw failures[0]?.error;
}

/** Yanıttaki ilk JSON nesnesini ayrıştırır; alanları çağıran doğrular. */
export async function generateJson(options: GenerateOptions): Promise<Record<string, unknown>> {
  const text = await generateText({ ...options, temperature: options.temperature ?? 0.6 });
  const cleaned = text.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) throw new AiFormatError("Yapay zekâ beklenen biçimde yanıt vermedi. Tekrar dene.");
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
    if (!isRecord(parsed)) throw new Error("nesne değil");
    return parsed;
  } catch {
    throw new AiFormatError("Yapay zekâ beklenen biçimde yanıt vermedi. Tekrar dene.");
  }
}
