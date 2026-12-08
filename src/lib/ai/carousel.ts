/**
 * Haberden carousel planı: yapay zekâdan beklenen JSON'un tipleri, istemi ve doğrulayıcısı.
 * Yapay zekâ koordinat veya tasarım kodu üretmez; yalnızca bu plan doğrulanıp sonra
 * `src/lib/posts/design.ts` tarafından editörün öğelerine çevrilir.
 * Bu dosya sunucuya bağımlı değildir; hem sunucuda hem testte kullanılabilir.
 */

import { CAPTION_LIMIT, parseHashtags } from "@/lib/posts/types";

export const CAROUSEL_MIN_SLIDES = 2;
export const CAROUSEL_MAX_SLIDES = 8;
export const CAROUSEL_MAX_PHOTOS = 3;

export const carouselTopics = [
  "yapay-zeka",
  "yazilim",
  "siber-guvenlik",
  "donanim",
  "oyun",
  "bilim",
  "girisimcilik",
  "kariyer",
  "universite",
  "genel",
] as const;
export type CarouselTopic = (typeof carouselTopics)[number];

export const carouselTopicLabels: Record<CarouselTopic, string> = {
  "yapay-zeka": "Yapay zekâ",
  yazilim: "Yazılım",
  "siber-guvenlik": "Siber güvenlik",
  donanim: "Donanım",
  oyun: "Oyun",
  bilim: "Bilim",
  girisimcilik: "Girişimcilik",
  kariyer: "Kariyer",
  universite: "Üniversite",
  genel: "Genel teknoloji",
};

/** Slayt yerleşimleri; her biri tasarım tarafında sabit, test edilmiş bir düzene karşılık gelir. */
export const slideLayouts = ["kapak", "bilgi", "vurgu", "alinti", "kod", "kapanis"] as const;
export type SlideLayout = (typeof slideLayouts)[number];

/** Arka plan: tam fotoğraf (üzerine okunurluk perdesi), yarı saydam fotoğraf veya yalnızca renk. */
export const backgroundModes = ["foto", "yari-saydam-foto", "renk"] as const;
export type BackgroundMode = (typeof backgroundModes)[number];

export const textPlacements = ["ust", "orta", "alt"] as const;
export type TextPlacement = (typeof textPlacements)[number];

/** Başlık yazı tipi: klasik (serif başlık), modern (düz başlık), karma (kapak serif, iç slaytlar düz). */
export const typographyStyles = ["klasik", "modern", "karma"] as const;
export type TypographyStyle = (typeof typographyStyles)[number];

export type CarouselPalette = {
  /** Ana zemin rengi. */
  background: string;
  /** İkincil zemin (bilgi kartları, şeritler). */
  surface: string;
  /** Vurgu (numara, çizgi, öne çıkan bilgi). */
  accent: string;
  /** Ana yazı rengi. */
  text: string;
  /** İkincil yazı rengi (açıklama, künye). */
  muted: string;
};

export type CarouselSlidePlan = {
  layout: SlideLayout;
  heading: string;
  body: string;
  /** "vurgu" yerleşiminde büyük yazılan kısa bilgi (sayı, tarih, kısa ifade); haberde geçmeli. */
  highlight: string;
  /** Openverse için İngilizce, kısa arama sorgusu; fotoğraf istenmiyorsa boş. */
  imageQuery: string;
  background: BackgroundMode;
  placement: TextPlacement;
  /** Tasarımcıya kısa not (ör. "koyu zemin, sol üstte ince vurgu çizgisi"); yalnızca bilgi amaçlı. */
  designNote: string;
  /** Yalnızca "kod" yerleşiminde: kısa kod örneği (satırlar \n ile, girinti korunur). */
  code: string;
};

export type CarouselPlan = {
  title: string;
  topic: CarouselTopic;
  concept: string;
  mood: string;
  palette: CarouselPalette;
  typography: TypographyStyle;
  caption: string;
  hashtags: string[];
  slides: CarouselSlidePlan[];
};

export type CarouselSource = {
  /** "haber": haberden; "bilgi": öğretici içerik (kaynak metin yok, sayı kontrolü yerine istatistik yasağı). */
  mode?: "haber" | "bilgi";
  /** Bilgi içeriğinde tekli gönderi: tek slayt. */
  single?: boolean;
  title: string;
  summary: string;
  /** Beslemeden gelen tam metin; yoksa boş. Uydurma kontrolü buna göre de yapılır. */
  content?: string;
  source: string;
  category: string;
  publishedAt?: string;
  aiTopic?: string;
  aiReason?: string;
};

/** Mobilde rahat okunurluk için metin sınırları (karakter). */
export const SLIDE_TEXT_LIMITS = {
  coverHeading: 70,
  heading: 60,
  coverBody: 110,
  body: 170,
  highlight: 24,
} as const;

/** Kod örneği sınırları: telefonda okunabilmesi için kısa satırlar. */
export const CODE_LIMITS = { lines: 7, lineLength: 36 } as const;

export const learningLevels = ["baslangic", "orta"] as const;
export type LearningLevel = (typeof learningLevels)[number];
export const learningLevelLabels: Record<LearningLevel, string> = { baslangic: "Başlangıç", orta: "Orta" };

/** İçerik stüdyosunda hazır öneri olarak gösterilen konular. */
export const learningSuggestions = [
  "Python'a giriş: değişkenler ve print",
  "Python'da listeler",
  "Git temelleri: commit ve branch",
  "Etkili prompt yazmanın 5 kuralı",
  "Yapay zekâ, makine öğrenmesi ve derin öğrenme farkı",
  "SQL temelleri: SELECT ve WHERE",
  "Veri yapıları: dizi, yığın ve kuyruk",
  "HTML ve CSS ile ilk web sayfası",
] as const;

/** Konuya göre güvenli varsayılan paletler (yapay zekânın paleti geçersizse kullanılır). */
export const topicPalettes: Record<CarouselTopic, CarouselPalette> = {
  "yapay-zeka": { background: "#101827", surface: "#1C2740", accent: "#7DD3FC", text: "#F8FAFC", muted: "#B6C3D8" },
  yazilim: { background: "#0F1B17", surface: "#18302A", accent: "#5EEAD4", text: "#F0FDF9", muted: "#A7C4BC" },
  "siber-guvenlik": { background: "#0B0F0C", surface: "#152019", accent: "#4ADE80", text: "#EEFCEF", muted: "#9DB8A3" },
  donanim: { background: "#16181D", surface: "#23262E", accent: "#F59E0B", text: "#F8F7F4", muted: "#B8B4AA" },
  oyun: { background: "#1A1033", surface: "#2A1B4D", accent: "#F472B6", text: "#FDF4FF", muted: "#C9B6E4" },
  bilim: { background: "#F4F7FB", surface: "#E3EBF5", accent: "#2563EB", text: "#0F1B2D", muted: "#4A5B73" },
  girisimcilik: { background: "#FBF6EE", surface: "#F1E5D1", accent: "#C2410C", text: "#2B1D12", muted: "#6B5644" },
  kariyer: { background: "#F7F4EF", surface: "#EFE6DB", accent: "#8B654A", text: "#4B382D", muted: "#7A6657" },
  universite: { background: "#F6F5F1", surface: "#E7E3D8", accent: "#1E3A5F", text: "#1B2433", muted: "#5B6473" },
  genel: { background: "#F7F4EF", surface: "#EFE6DB", accent: "#8B654A", text: "#4B382D", muted: "#7A6657" },
};

export type CarouselValidation =
  { ok: true; plan: CarouselPlan; warnings: string[] } | { ok: false; problems: string[] };

// ---------------------------------------------------------------------------
// İstem
// ---------------------------------------------------------------------------

export function carouselPrompt(source: CarouselSource, fencedMaterial: string) {
  return `Aşağıdaki haberden kulübün Instagram hesabı için profesyonel bir haber CAROUSEL'i planla.
Sen bir haber tasarımı editörüsün: önce haberi analiz et, sonra konuya özgü bir görsel kimlik ve hikâye akışı belirle.

${fencedMaterial}

Slayt sayısı (${CAROUSEL_MIN_SLIDES}-${CAROUSEL_MAX_SLIDES}):
- Haberdeki AYRI bilgi birimlerini say (gelişme, detay, veri, etki). Her slayt TEK bir ana fikir taşır.
- Elindeki bilgi yalnızca yukarıdaki haber metni. ${source.content ? "Tam metin var: önemli gelişmeleri, ayrıntıları ve verileri slaytlara dağıt; önemsiz ayrıntıyı ve tekrarı at." : "Yalnızca kısa özet var: 2-3 slayt yap, özetin dışına çıkma."}
- Aynı bilgiyi farklı slaytlarda tekrarlama; dolgu, genel geçer veya boş cümle yazma. Gereksiz slayt üretme.
- İlk slayt "kapak": dikkat çekici, kısa başlık. Son slayt istersen "kapanis": haberin öğrenciler için önemi veya kısa bir soru.

Metin kuralları:
- Başlık kapakta en fazla ${SLIDE_TEXT_LIMITS.coverHeading}, diğerlerinde en fazla ${SLIDE_TEXT_LIMITS.heading} karakter.
- Açıklama kapakta en fazla ${SLIDE_TEXT_LIMITS.coverBody}, diğerlerinde en fazla ${SLIDE_TEXT_LIMITS.body} karakter; 1-2 kısa cümle, telefonda rahat okunur.
- Başlık ve açıklama birbirini tamamlasın; açıklama başlığı tekrar etmesin.
- Haberde olmayan sayı, tarih, kişi, şirket veya alıntı YAZMA. Kesin olmayanı kesinmiş gibi yazma; yorumunu haber gibi sunma.
- Haberin KESİNLİK DERECESİNİ koru: "tartışıyor", "değerlendiriyor", "planlıyor", "iddia ediliyor", "iddiaya göre" gibi ifadeleri "çalışıyor", "yapacak", "başlattı" gibi kesin ifadelere çevirme. Kaynak bir rapora dayanıyorsa (ör. "Bloomberg'e göre") bunu belirt.
- Bu kural HER SLAYT için ayrı geçerli: haber bir tarihi veya adımı "planlıyor" diye veriyorsa slaytta da "planlıyor" yaz, "kabul edecek" ya da "başlayacak" yazma.
- Ayrı rakamları birleştirme: haberde iki ayrı kaleme ait iki rakam varsa (ör. "App Store'dan 20 milyar, Google anlaşmasından da 20 milyar") ikisini tek rakam gibi yazma; ya ikisini ayrı ayrı ver ya yalnız birini seç.
- Haberde olmayan arka plan bilgisi, tanım veya genel açıklama EKLEME; her slayt yalnızca haberdeki bilgiye dayanır. Haber kısa ise daha az slayt yap.
- Kapanış slaytı reklam ya da slogan gibi olmasın ("trendi yakala!" gibi); haberin öğrenciler için önemini sakin bir cümleyle söyle veya kısa bir soru sor.
- "highlight" yalnızca "vurgu" yerleşiminde ve haberde AYNEN geçen kısa bir bilgi (sayı, tarih, isim) ise dolu olsun, yoksa boş bırak.

Tasarım:
- Konuya göre görsel atmosfer seç (ör. yapay zekâ: teknolojik ve dijital; oyun: dinamik; üniversite: akademik ve sade; girişimcilik: iş dünyası; bilim: temiz ve modern).
- Palet: 5 renk, "#RRGGBB". Yazı ile zemin arasında güçlü kontrast olsun; tüm slaytlar aynı paleti kullanır.
- "typography": "klasik" (serif başlık), "modern" (düz başlık) veya "karma".
- Fotoğraf kullanılmaz: her slaytta "background": "renk" ve "imageQuery": "" yaz. Görsel dili renk, tipografi ve yerleşimle kur.
- "placement": metnin slayttaki yeri ("ust", "orta", "alt").

Yalnızca şu JSON nesnesiyle yanıt ver:
{
  "title": "Ekip içi kısa gönderi adı (en fazla 80 karakter)",
  "topic": "${carouselTopics.join('" | "')}",
  "concept": "Tek cümlelik tasarım konsepti",
  "mood": "Görsel atmosfer (birkaç kelime)",
  "palette": { "background": "#RRGGBB", "surface": "#RRGGBB", "accent": "#RRGGBB", "text": "#RRGGBB", "muted": "#RRGGBB" },
  "typography": "klasik | modern | karma",
  "caption": "Instagram açıklaması: 2-3 kısa paragraf, öğrenciye ne kazandırdığını anlat, sonda kısa soru veya çağrı. Hashtag yazma. En fazla 1200 karakter.",
  "hashtags": ["#... konuya uygun en fazla 8 etiket"],
  "slides": [
    {
      "layout": "${slideLayouts.join(" | ")}",
      "heading": "...",
      "body": "...",
      "highlight": "",
      "imageQuery": "",
      "background": "${backgroundModes.join(" | ")}",
      "placement": "${textPlacements.join(" | ")}",
      "designNote": "Kısa tasarım notu"
    }
  ]
}

Kaynak adı: ${source.source}`;
}

/** Öğretici (bilgi) carousel'i veya tekli gönderisi için istem. */
export function learningPrompt(topic: string, level: LearningLevel, single: boolean, fencedTopic: string) {
  const count = single
    ? `Yalnızca 1 slayt üret ("kapak"): konunun en önemli tek fikri, kısa ve akılda kalıcı.`
    : `Slayt sayısı 4-${CAROUSEL_MAX_SLIDES}. İlk slayt "kapak" (konuyu merak uyandıran kısa başlık). Ardından her slayt TEK bir kavram veya adım. Son slayt "kapanis": kısa özet ve okuyucuya küçük bir "kendin dene" görevi.`;
  return `Kulübün Instagram hesabı için öğretici bir ${single ? "TEKLİ gönderi" : "CAROUSEL"} hazırla. Sen deneyimli bir yazılım ve yapay zekâ eğitmenisin; üniversite öğrencilerine anlatıyorsun.

${fencedTopic}

Seviye: ${learningLevelLabels[level]}${level === "baslangic" ? " (hiç bilmeyen biri anlayabilmeli; terimleri basitçe açıkla)" : " (temeli bilen biri için; bir adım ileri götür)"}.

Akış:
- ${count}
- Konuyu mantıklı bir sırayla anlat: önce ne olduğu ve neden önemli, sonra nasıl kullanıldığı, sonra sık yapılan hata veya ipucu.
- Aynı bilgiyi tekrarlama, dolgu cümle yazma.

Kod örnekleri:
- Konu programlama ise ilgili slaytlarda "layout": "kod" kullan ve "code" alanına KISA, ÇALIŞAN bir örnek yaz: en fazla ${CODE_LIMITS.lines} satır, her satır en fazla ${CODE_LIMITS.lineLength} karakter. Girintiyi boşlukla yaz (4 boşluk), satırları \n ile ayır.
- Kod yalnızca dilin standart, uzun süredir var olan özelliklerini kullansın; harici kütüphane, sürüme bağlı veya yeni çıkmış özellik kullanma.
- "kod" slaytında "body" kodun ne yaptığını 1 kısa cümleyle anlatır. Diğer yerleşimlerde "code" boş olsun.
- Programlama dışı konularda (ör. yapay zekâ kavramları) "kod" kullanma.

Doğruluk:
- Yalnızca genel kabul görmüş, kalıcı bilgileri yaz. Emin olmadığın bilgiyi yazma.
- İstatistik, yüzde, yıl, tarih, sürüm numarası, fiyat, "en yeni / en popüler / son çıkan" gibi değişebilen iddialar YAZMA. Kişi veya şirket hakkında güncel iddia yazma.

Metin kuralları:
- Başlık kapakta en fazla ${SLIDE_TEXT_LIMITS.coverHeading}, diğerlerinde en fazla ${SLIDE_TEXT_LIMITS.heading} karakter.
- Açıklama kapakta en fazla ${SLIDE_TEXT_LIMITS.coverBody}, diğerlerinde en fazla ${SLIDE_TEXT_LIMITS.body} karakter; 1-2 kısa cümle, telefonda rahat okunur. Türkçe yaz; teknik terimlerin yaygın İngilizce adını parantezde verebilirsin.
- Slayt başlık ve açıklamalarında emoji kullanma (açıklama metninde en fazla 1-2 emoji olabilir).
- Kodda değişken adlarını Türkçe ve anlaşılır seç (ör. "sayilar", "meyveler"); Türkçe karakter kullanma.
- "highlight" yalnızca "vurgu" yerleşiminde: kavramın 1-3 kelimelik adı (ör. "Liste", "Commit"). Sayı kullanma.

Tasarım:
- Konuya uygun görsel atmosfer seç; programlama için koyu, sade ve teknik bir palet iyi çalışır.
- Palet: 5 renk, "#RRGGBB"; yazı ile zemin arasında güçlü kontrast. "typography": "klasik", "modern" veya "karma".
- Fotoğraf kullanılmaz: her slaytta "background": "renk" ve "imageQuery": "" yaz.

Yalnızca şu JSON nesnesiyle yanıt ver:
{
  "title": "Ekip içi kısa gönderi adı (en fazla 80 karakter)",
  "topic": "${carouselTopics.join('" | "')}",
  "concept": "Tek cümlelik tasarım konsepti",
  "mood": "Görsel atmosfer (birkaç kelime)",
  "palette": { "background": "#RRGGBB", "surface": "#RRGGBB", "accent": "#RRGGBB", "text": "#RRGGBB", "muted": "#RRGGBB" },
  "typography": "klasik | modern | karma",
  "caption": "Instagram açıklaması: 2-3 kısa paragraf (her biri en fazla 2-3 cümle). Öğrencinin ne öğreneceğini söyle, sonda kaydetmeye veya denemeye davet et. Hashtag yazma. En fazla 1000 karakter.",
  "hashtags": ["#... konuya uygun en fazla 8 etiket"],
  "slides": [
    {
      "layout": "${slideLayouts.join(" | ")}",
      "heading": "...",
      "body": "...",
      "highlight": "",
      "code": "",
      "imageQuery": "",
      "background": "renk",
      "placement": "${textPlacements.join(" | ")}",
      "designNote": "Kısa tasarım notu"
    }
  ]
}`;
}

/** Doğrulama sorunlarını bildirip yeniden deneme istemi. */
export function carouselRetryPrompt(basePrompt: string, problems: string[]) {
  return `${basePrompt}

ÖNCEKİ YANITIN KURALLARA UYMADI. Şunları düzelterek JSON'u baştan yaz:
${problems
  .slice(0, 8)
  .map((problem) => `- ${problem}`)
  .join("\n")}`;
}

// ---------------------------------------------------------------------------
// Doğrulama
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function oneOf<T extends string>(list: readonly T[], value: unknown): T | null {
  return typeof value === "string" && (list as readonly string[]).includes(value.trim()) ? (value.trim() as T) : null;
}

function cleanText(value: unknown) {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ")
    .replace(/[*_`#]{2,}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Kod örneğini temizler: satır ve girintiyi korur, ``` çitlerini ve sekmeleri düzeltir. */
function cleanCode(value: unknown) {
  if (typeof value !== "string") return "";
  return value
    .replace(/\r\n/g, "\n")
    .replace(/^\s*```[\w-]*\s*\n?/, "")
    .replace(/\n?\s*```\s*$/, "")
    .replace(/\t/g, "    ")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
    .split("\n")
    .map((line) => line.replace(/\s+$/, ""))
    .join("\n")
    .replace(/^\n+|\n+$/g, "");
}

/** Tüm satırlarda ortak olan baştaki girintiyi kaldırır (yapay zekâ kodu bütünüyle içeriden yazabiliyor). */
function dedent(code: string) {
  const lines = code.split("\n");
  const indents = lines.filter((line) => line.trim()).map((line) => line.match(/^ */)?.[0].length ?? 0);
  const common = indents.length ? Math.min(...indents) : 0;
  return common
    ? lines.map((line) => line.slice(Math.min(common, line.match(/^ */)?.[0].length ?? 0))).join("\n")
    : code;
}

/** Bilgi içeriğinde yasak: yüzde, yıl, sürüm numarası, "en yeni" gibi değişebilen iddialar. */
function volatileClaim(text: string) {
  return /%|\byüzde\b|\b(1[89]|20)\d{2}\b|\bv?\d+\.\d+(\.\d+)?\b|\ben (yeni|son|popüler)\b|\bson çıkan\b/i.test(text);
}

/** Metni sınırına sığdırır: önce cümle sonundan, olmazsa kelime sınırından keser. */
export function fitText(text: string, max: number) {
  if (text.length <= max) return text;
  const slice = text.slice(0, max);
  const sentenceEnd = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("! "), slice.lastIndexOf("? "));
  if (sentenceEnd >= max * 0.5) return slice.slice(0, sentenceEnd + 1).trim();
  // Başlıklarda "…" yerine iki nokta, noktalı virgül, tire veya virgülden temiz kes.
  const clause = Math.max(
    slice.lastIndexOf(": "),
    slice.lastIndexOf("; "),
    slice.lastIndexOf(" – "),
    slice.lastIndexOf(" - "),
    slice.lastIndexOf(", "),
  );
  if (clause >= max * 0.4)
    return slice
      .slice(0, clause)
      .replace(/[\s:;,–-]+$/, "")
      .trim();
  const space = slice.lastIndexOf(" ");
  return `${slice.slice(0, space > max * 0.5 ? space : max - 1).trimEnd()}…`;
}

function isHex(value: unknown): value is string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim());
}

/** Göreli parlaklık (WCAG). */
function luminance(hex: string) {
  const channels = [1, 3, 5].map((index) => {
    const value = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
}

export function contrastRatio(a: string, b: string) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

/** Zemin üzerinde okunur yazı rengi: istenen renk yeterliyse o, değilse siyah/beyazdan iyisi. */
export function readableOn(background: string, preferred: string, minimum = 4.5) {
  if (contrastRatio(background, preferred) >= minimum) return preferred.toUpperCase();
  return contrastRatio(background, "#FFFFFF") >= contrastRatio(background, "#111111") ? "#FFFFFF" : "#111111";
}

function validatePalette(value: unknown, topic: CarouselTopic, warnings: string[]): CarouselPalette {
  const fallback = topicPalettes[topic];
  if (!isRecord(value)) {
    warnings.push("Palet eksikti; konunun varsayılan paleti kullanıldı.");
    return fallback;
  }
  const keys = ["background", "surface", "accent", "text", "muted"] as const;
  if (!keys.every((key) => isHex(value[key]))) {
    warnings.push("Paletteki renkler geçersizdi; konunun varsayılan paleti kullanıldı.");
    return fallback;
  }
  const palette = Object.fromEntries(
    keys.map((key) => [key, String(value[key]).trim().toUpperCase()]),
  ) as CarouselPalette;
  // Okunurluk: ana yazı zemin üzerinde en az 4.5:1, ikincil yazı en az 3:1 olmalı.
  if (contrastRatio(palette.background, palette.text) < 4.5) {
    palette.text = readableOn(palette.background, palette.text);
    warnings.push("Yazı rengi okunurluk için düzeltildi.");
  }
  if (contrastRatio(palette.background, palette.muted) < 3)
    palette.muted = readableOn(palette.background, palette.muted, 3);
  if (contrastRatio(palette.surface, palette.text) < 4.5) palette.surface = palette.background;
  return palette;
}

/** Metindeki sayıları (1.200, 3,5, 2026, %40 gibi) sade biçimde çıkarır. */
function numbersIn(text: string) {
  return (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((value) => value.replace(/[.,]/g, ""));
}

function normalizeWords(text: string) {
  return text
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9ıüşöçğ\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2);
}

function similarity(a: string, b: string) {
  const left = new Set(normalizeWords(a));
  const right = new Set(normalizeWords(b));
  if (left.size === 0 || right.size === 0) return 0;
  let shared = 0;
  for (const word of left) if (right.has(word)) shared++;
  return shared / Math.min(left.size, right.size);
}

function cleanQuery(value: unknown) {
  return cleanText(value)
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 6)
    .join(" ")
    .slice(0, 60);
}

/**
 * Yapay zekânın yanıtını doğrular ve güvenli bir plana çevirir.
 * `strict` (ilk deneme) iken yapısal sorunlar yeniden deneme için `problems` olarak döner;
 * ikinci denemede küçük sorunlar düzeltilir, ancak kullanılamaz yanıtlar yine reddedilir.
 */
export function validateCarouselPlan(raw: unknown, source: CarouselSource, strict: boolean): CarouselValidation {
  const problems: string[] = [];
  const warnings: string[] = [];
  if (!isRecord(raw)) return { ok: false, problems: ["Yanıt bir JSON nesnesi değil."] };

  const topic = oneOf(carouselTopics, raw.topic) ?? "genel";
  const palette = validatePalette(raw.palette, topic, warnings);
  const typography = oneOf(typographyStyles, raw.typography) ?? "karma";

  const learning = source.mode === "bilgi";
  const sourceText = `${source.title} ${source.summary} ${source.content ?? ""} ${source.publishedAt ?? ""}`;
  const sourceNumbers = new Set(numbersIn(sourceText));
  // Haberde: kaynakta geçmeyen sayı uydurmadır. Bilgi içeriğinde: değişebilen iddia (yüzde, yıl, sürüm) yasaktır.
  const invented = (text: string) =>
    learning ? volatileClaim(text) : numbersIn(text).some((number) => !sourceNumbers.has(number));
  const minSlides = learning && source.single ? 1 : CAROUSEL_MIN_SLIDES;
  const maxSlides = learning && source.single ? 1 : CAROUSEL_MAX_SLIDES;

  const rawSlides = Array.isArray(raw.slides) ? raw.slides.filter(isRecord) : [];
  if (rawSlides.length === 0) return { ok: false, problems: ['"slides" dizisi boş veya eksik.'] };

  const slides: CarouselSlidePlan[] = [];
  let photos = 0;
  rawSlides.slice(0, maxSlides + 2).forEach((item, position) => {
    const isFirst = slides.length === 0;
    let layout = oneOf(slideLayouts, item.layout) ?? (isFirst ? "kapak" : "bilgi");
    if (isFirst) layout = "kapak";
    else if (layout === "kapak") layout = "bilgi";

    const headingLimit = isFirst ? SLIDE_TEXT_LIMITS.coverHeading : SLIDE_TEXT_LIMITS.heading;
    const bodyLimit = isFirst ? SLIDE_TEXT_LIMITS.coverBody : SLIDE_TEXT_LIMITS.body;
    let heading = cleanText(item.heading);
    let body = cleanText(item.body);
    let highlight = cleanText(item.highlight);

    if (!heading) {
      if (isFirst) heading = source.title;
      else {
        warnings.push(`${position + 1}. slaytın başlığı boştu; slayt çıkarıldı.`);
        return;
      }
    }
    if (strict && heading.length > headingLimit + 10)
      problems.push(
        `${position + 1}. slaytın başlığı çok uzun (${heading.length} karakter, en fazla ${headingLimit}).`,
      );
    if (strict && body.length > bodyLimit + 20)
      problems.push(`${position + 1}. slaytın açıklaması çok uzun (${body.length} karakter, en fazla ${bodyLimit}).`);
    heading = fitText(heading, headingLimit);
    body = fitText(body, bodyLimit);

    // Uydurma kontrolü: haberde geçmeyen sayı (bilgi içeriğinde değişebilen iddia) içeren metin kullanılmaz.
    const claimLabel = learning
      ? "doğrulanamayan güncel bir iddia (yüzde, yıl veya sürüm)"
      : "haberde geçmeyen bir sayı";
    if (invented(heading)) {
      if (strict) problems.push(`${position + 1}. slaytın başlığında ${claimLabel} var.`);
      if (!isFirst) {
        warnings.push(`${position + 1}. slayt ${claimLabel} içerdiği için çıkarıldı.`);
        return;
      }
      heading = fitText(source.title, headingLimit);
    }
    if (invented(body)) {
      if (strict) problems.push(`${position + 1}. slaytın açıklamasında ${claimLabel} var.`);
      body = "";
    }

    // Kod örneği: yalnızca "kod" yerleşiminde ve sınırlar içinde.
    let code = layout === "kod" ? dedent(cleanCode(item.code)) : "";
    if (layout === "kod") {
      const lines = code.split("\n");
      const longest = Math.max(0, ...lines.map((line) => line.length));
      if (!code) {
        layout = "bilgi";
      } else if (lines.length > CODE_LIMITS.lines || longest > CODE_LIMITS.lineLength) {
        if (strict)
          problems.push(
            `${position + 1}. slaytın kodu çok uzun (en fazla ${CODE_LIMITS.lines} satır, satır başına ${CODE_LIMITS.lineLength} karakter).`,
          );
        if (lines.length > CODE_LIMITS.lines + 2 || longest > CODE_LIMITS.lineLength + 8) {
          warnings.push(`${position + 1}. slaytın kodu sığmadığı için çıkarıldı.`);
          code = "";
          layout = "bilgi";
        }
      }
    }
    if (layout === "kod" && isFirst) layout = "kapak";
    if (highlight && (invented(highlight) || highlight.length > SLIDE_TEXT_LIMITS.highlight)) highlight = "";
    if (layout === "vurgu" && !highlight) layout = "bilgi";
    if (layout !== "vurgu") highlight = "";

    // Tekrar kontrolü: önceki slaytlardan biriyle büyük ölçüde aynıysa atla.
    const text = `${heading} ${body}`;
    if (slides.some((previous) => similarity(`${previous.heading} ${previous.body}`, text) > 0.75)) {
      if (strict) problems.push(`${position + 1}. slayt önceki bir slaytı tekrar ediyor.`);
      warnings.push(`${position + 1}. slayt tekrar ettiği için çıkarıldı.`);
      return;
    }

    let background = oneOf(backgroundModes, item.background) ?? "renk";
    let imageQuery = cleanQuery(item.imageQuery);
    if (background !== "renk" && (!imageQuery || photos >= CAROUSEL_MAX_PHOTOS)) background = "renk";
    if (background === "renk") imageQuery = "";
    else photos++;

    slides.push({
      layout,
      heading,
      body,
      highlight,
      imageQuery,
      background,
      placement: oneOf(textPlacements, item.placement) ?? (layout === "kapak" ? "alt" : "orta"),
      designNote: fitText(cleanText(item.designNote), 160),
      code: layout === "kod" ? code : "",
    });
  });

  if (slides.length > maxSlides) {
    // Fazlası varsa kapanışı koruyarak kırp.
    const closing = maxSlides > 1 && slides[slides.length - 1].layout === "kapanis" ? slides[slides.length - 1] : null;
    slides.splice(closing ? maxSlides - 1 : maxSlides);
    if (closing) slides.push(closing);
    warnings.push(`Slayt sayısı ${maxSlides} ile sınırlandı.`);
  }
  if (slides.length < minSlides) problems.push(`En az ${minSlides} kullanılabilir slayt gerekli.`);
  if (slides.length > 1 && slides[slides.length - 1].layout === "kapak") slides[slides.length - 1].layout = "kapanis";

  const caption = fitText(
    typeof raw.caption === "string"
      ? raw.caption
          .replace(/\r\n/g, "\n")
          .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "")
          .trim()
      : "",
    Math.min(CAPTION_LIMIT, 1600),
  );
  let safeCaption = caption;
  if (caption && invented(caption)) {
    if (strict)
      problems.push(
        learning
          ? "Açıklama metninde doğrulanamayan güncel bir iddia (yüzde, yıl veya sürüm) var."
          : "Açıklama metninde haberde geçmeyen bir sayı var.",
      );
    // Haberde geçmeyen sayı içeren cümleleri çıkar.
    safeCaption = caption
      .split(/(?<=[.!?])\s+/)
      .filter((sentence) => !invented(sentence))
      .join(" ")
      .trim();
    warnings.push("Açıklamadaki doğrulanamayan cümleler çıkarıldı.");
  }
  if (!safeCaption) problems.push('"caption" boş.');

  if (problems.length > 0 && (strict || slides.length < minSlides || !safeCaption)) return { ok: false, problems };

  const rawTags = Array.isArray(raw.hashtags)
    ? raw.hashtags.filter((tag): tag is string => typeof tag === "string")
    : [];
  return {
    ok: true,
    warnings,
    plan: {
      title: fitText(cleanText(raw.title) || source.title, 120),
      topic,
      concept: fitText(cleanText(raw.concept), 200),
      mood: fitText(cleanText(raw.mood), 80),
      palette,
      typography,
      caption: safeCaption,
      hashtags: parseHashtags(rawTags.join(" ")).slice(0, 10),
      slides,
    },
  };
}
