/**
 * Doğrulanmış carousel planını (src/lib/ai/carousel.ts) editörün slaytlarına çevirir.
 * Yapay zekâ hiçbir koordinat üretmez: yerleşimler burada sabit kurallarla, yazı boyutları ise
 * metnin kutuya sığacağı şekilde hesaplanır. Çıktı mevcut `SlideDesign` yapısıdır; her öğe
 * editörde taşınabilir, değiştirilebilir ve silinebilir.
 * Sunucuya bağımlı değildir (tarayıcıda ve testte çalışır).
 */

import { INSTAGRAM_HANDLE } from "@/lib/mock/user";
import {
  contrastRatio,
  readableOn,
  type CarouselPlan,
  type CarouselSlidePlan,
  type TypographyStyle,
} from "@/lib/ai/carousel";
import {
  canvasSizes,
  describeSlide,
  element,
  type CanvasSizeId,
  type DesignElement,
  type DesignFont,
  type SlideDesign,
  type TextRole,
} from "./design";

/** Bir slayttaki fotoğraf: zaten küçültülmüş data URL ve lisans atfı. */
export type PlannedImage = { src: string; credit: string };

export type ClubLogoOption = {
  /** Havuzdan seçilmiş, küçültülmüş logo (data URL). */
  src: string;
  /** "kose": sağ altta küçük; "orta": slaytın ortasında büyük, çok soluk filigran. */
  position: "kose" | "orta";
  /** 0.05–1 arası görünürlük. */
  opacity: number;
};

export type BuildOptions = {
  size: CanvasSizeId;
  /** Slayt sırasına göre fotoğraflar; fotoğrafı olmayan slayt için boş. */
  images?: (PlannedImage | null | undefined)[];
  sourceName?: string;
  clubLogo?: ClubLogoOption | null;
  /** Sol üstteki kurum logosu (Bartın Üniversitesi), slayt yazı rengine boyanmış data URL. */
  headerLogo?: string | null;
};

/** Kurum logosu sabit dosyası (public/). Beyaz, şeffaf zeminli PNG beklenir; yazı rengine boyanır. */
export const HEADER_LOGO_PATH = "/bartin-universitesi-logo.png";

/** Kurum logosunun boyanacağı renk: slaytlardaki ana yazı rengiyle aynı. */
export function headerLogoColor(plan: CarouselPlan) {
  return readableOn(plan.palette.background, plan.palette.text);
}

// ---------------------------------------------------------------------------
// Düz renk karesi: dikdörtgen, çizgi ve okunurluk perdesi için 1×1 PNG
// ---------------------------------------------------------------------------

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: number[]) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function u32(value: number) {
  return [(value >>> 24) & 0xff, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff];
}

function chunk(type: string, data: number[]) {
  const head = [...type].map((char) => char.charCodeAt(0));
  return [...u32(data.length), ...head, ...data, ...u32(crc32([...head, ...data]))];
}

const solidCache = new Map<string, string>();

/** Sıkıştırmasız zlib akışı (stored bloklar, en fazla 65535 bayt) ve Adler-32. */
function storedZlib(raw: number[]) {
  let adlerA = 1;
  let adlerB = 0;
  for (const byte of raw) {
    adlerA = (adlerA + byte) % 65521;
    adlerB = (adlerB + adlerA) % 65521;
  }
  const out = [0x78, 0x01];
  for (let start = 0; start < raw.length || start === 0; start += 65535) {
    const block = raw.slice(start, start + 65535);
    const last = start + 65535 >= raw.length ? 1 : 0;
    out.push(last, block.length & 0xff, block.length >> 8, ~block.length & 0xff, (~block.length >> 8) & 0xff, ...block);
    if (last) break;
  }
  out.push(...u32(((adlerB << 16) | adlerA) >>> 0));
  return out;
}

function toBase64(bytes: number[]) {
  let text = "";
  for (let start = 0; start < bytes.length; start += 8192) {
    text += String.fromCharCode(...bytes.slice(start, start + 8192));
  }
  return btoa(text);
}

const heartCache = new Map<string, string>();

/** Kenarları yumuşatılmış, şeffaf zeminli kalp ikonu (PNG data URL). */
export function heartImage(hex: string, size = 48) {
  const color = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.toUpperCase() : "#ED4956";
  const key = `${color}-${size}`;
  const cached = heartCache.get(key);
  if (cached) return cached;
  const [r, g, b] = [1, 3, 5].map((index) => Number.parseInt(color.slice(index, index + 2), 16));
  const samples = 4;
  const raw: number[] = [];
  for (let py = 0; py < size; py++) {
    raw.push(0);
    for (let px = 0; px < size; px++) {
      let inside = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          // Kalp eğrisi: (x² + y² − 1)³ − x²·y³ ≤ 0, kutuya ortalanmış.
          const x = ((px + (sx + 0.5) / samples) / size - 0.5) * 2.6;
          const y = -((py + (sy + 0.5) / samples) / size - 0.5) * 2.6 + 0.15;
          const base = x * x + y * y - 1;
          if (base * base * base - x * x * y * y * y <= 0) inside++;
        }
      }
      raw.push(r, g, b, Math.round((inside / (samples * samples)) * 255));
    }
  }
  const png = [
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    ...chunk("IHDR", [...u32(size), ...u32(size), 8, 6, 0, 0, 0]),
    ...chunk("IDAT", storedZlib(raw)),
    ...chunk("IEND", []),
  ];
  const url = `data:image/png;base64,${toBase64(png)}`;
  heartCache.set(key, url);
  return url;
}

/** Tek renkli 1×1 PNG (yaklaşık 90 karakterlik data URL). */
export function solidColorImage(hex: string) {
  const color = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.toUpperCase() : "#000000";
  const cached = solidCache.get(color);
  if (cached) return cached;
  const [r, g, b] = [1, 3, 5].map((index) => Number.parseInt(color.slice(index, index + 2), 16));
  const raw = [0, r, g, b];
  // Sıkıştırmasız zlib akışı: başlık, tek "stored" blok, Adler-32.
  let adlerA = 1;
  let adlerB = 0;
  for (const byte of raw) {
    adlerA = (adlerA + byte) % 65521;
    adlerB = (adlerB + adlerA) % 65521;
  }
  const zlib = [
    0x78,
    0x01,
    0x01,
    raw.length,
    0x00,
    ~raw.length & 0xff,
    0xff,
    ...raw,
    ...u32(((adlerB << 16) | adlerA) >>> 0),
  ];
  const png = [
    0x89,
    0x50,
    0x4e,
    0x47,
    0x0d,
    0x0a,
    0x1a,
    0x0a,
    ...chunk("IHDR", [...u32(1), ...u32(1), 8, 2, 0, 0, 0]),
    ...chunk("IDAT", zlib),
    ...chunk("IEND", []),
  ];
  const url = `data:image/png;base64,${btoa(String.fromCharCode(...png))}`;
  solidCache.set(color, url);
  return url;
}

// ---------------------------------------------------------------------------
// Metin sığdırma (önizleme ve PNG indirme: satır yüksekliği 1.2, kutu dışı kesilir)
// ---------------------------------------------------------------------------

const LINE_HEIGHT = 1.2;
const CORNER_LOGO_WIDTH = 132;
const FOOTER_SIZE = 24;
/** Türkçe büyük harflerin üst noktası (İ) ve çengellerin (Ş, Ç) kesilmemesi için pay. */
const GLYPH_PAD = 0.3;
/** 1080 px tuvalde telefonda okunur en küçük gövde yazısı. */
export const MIN_READABLE_PX = 26;

/** Ölçülmüş karakter genişlikleri (em): Newsreader 500 ve Geist 400, uygulamanın kullandığı fontlar. */
const GLYPH_WIDTHS: Record<Exclude<DesignFont, "mono">, Record<string, string>> = {
  display: {
    "0.20": "'",
    "0.22": " ",
    "0.24": ".,’",
    "0.26": "j:",
    "0.27": ";",
    "0.28": "l!",
    "0.29": "ıi()",
    "0.35": "Iİ",
    "0.36": "ft-",
    "0.40": "sş",
    "0.41": "r",
    "0.43": "“”",
    "0.44": "z",
    "0.45": "cç",
    "0.46": "J?",
    "0.47": "ae",
    "0.51": "gğ",
    "0.52": "x",
    "0.53": "oö",
    "0.54": "vy",
    "0.55": "uü",
    "0.56": "bkq",
    "0.57": "dhpSŞ",
    "0.58": "n",
    "0.59": "0123456789",
    "0.60": "F",
    "0.62": "L",
    "0.63": "P",
    "0.64": "Z",
    "0.65": "E",
    "0.66": "B",
    "0.67": "R",
    "0.68": "T",
    "0.70": "Y",
    "0.71": "CÇV",
    "0.73": "A",
    "0.74": "X",
    "0.75": "K",
    "0.76": "wGĞ",
    "0.77": "D",
    "0.78": "NOÖUÜQ",
    "0.81": "%",
    "0.82": "H",
    "0.85": "m",
    "1.00": "MW",
  },
  sans: {
    "0.18": "'",
    "0.20": ".,’",
    "0.21": "!",
    "0.24": "ıi",
    "0.25": " ",
    "0.26": "j",
    "0.27": "lIİ()",
    "0.30": ":;",
    "0.37": "“”",
    "0.38": "1r",
    "0.39": "t",
    "0.40": "f",
    "0.42": "-",
    "0.52": "7sş",
    "0.54": "vyzZ",
    "0.55": "acçT",
    "0.56": "e?",
    "0.57": "oöuü",
    "0.58": "hnxLY",
    "0.59": "69gğkF",
    "0.60": "8bdpqEJ",
    "0.61": "3X",
    "0.62": "24",
    "0.63": "5",
    "0.64": "KSŞ",
    "0.65": "P",
    "0.66": "0",
    "0.67": "ARV",
    "0.68": "B",
    "0.69": "DUÜ",
    "0.70": "CÇGĞ",
    "0.71": "H",
    "0.73": "Q",
    "0.74": "NOÖ",
    "0.80": "%",
    "0.82": "w",
    "0.88": "mM",
    "0.94": "W",
  },
};

const widthLookup: Record<DesignFont, Map<string, number>> = {
  display: new Map(
    Object.entries(GLYPH_WIDTHS.display).flatMap(([width, chars]) => [...chars].map((char) => [char, Number(width)])),
  ),
  sans: new Map(
    Object.entries(GLYPH_WIDTHS.sans).flatMap(([width, chars]) => [...chars].map((char) => [char, Number(width)])),
  ),
  mono: new Map(),
};

/** Geist Mono'da her karakter 0.6 em genişliğindedir. */
const MONO_WIDTH = 0.6;

function charWidth(char: string, font: DesignFont) {
  if (font === "mono") return MONO_WIDTH;
  return widthLookup[font].get(char) ?? 0.62;
}

/** Yazının piksel genişliği tahmini (ölçülmüş genişlikler, %4 güvenlik payıyla). */
export function estimateWidth(text: string, fontSize: number, font: DesignFont, letterSpacingEm = 0) {
  let units = 0;
  for (const char of text) units += charWidth(char, font) + letterSpacingEm;
  return units * fontSize * 1.04;
}

/** Kelime kelime satıra böler; tek kelime satırdan uzunsa kırılır (önizleme de `break-words` kullanır). */
export function wrapEstimate(text: string, fontSize: number, font: DesignFont, maxWidth: number, letterSpacingEm = 0) {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (estimateWidth(next, fontSize, font, letterSpacingEm) <= maxWidth) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = word;
      while (estimateWidth(line, fontSize, font, letterSpacingEm) > maxWidth && line.length > 1) {
        let cut = line.length - 1;
        while (cut > 1 && estimateWidth(line.slice(0, cut), fontSize, font, letterSpacingEm) > maxWidth) cut--;
        lines.push(line.slice(0, cut));
        line = line.slice(cut);
      }
    }
    lines.push(line);
  }
  return lines;
}

function textHeight(lines: number, fontSize: number) {
  return Math.ceil(lines * fontSize * LINE_HEIGHT + fontSize * GLYPH_PAD);
}

type TextSpec = {
  id: string;
  role: TextRole;
  text: string;
  font: DesignFont;
  color: string;
  preferred: number;
  min: number;
  align: "left" | "center";
  letterSpacingEm?: number;
};

type Measured = TextSpec & { fontSize: number; height: number };

function measure(spec: TextSpec, width: number, fontSize: number): Measured {
  const lines = spec.text ? wrapEstimate(spec.text, fontSize, spec.font, width, spec.letterSpacingEm ?? 0).length : 0;
  return { ...spec, fontSize, height: spec.text ? textHeight(lines, fontSize) : 0 };
}

/**
 * Bir metin yığınını (başlık, açıklama…) verilen yüksekliğe sığdırır: önce en büyük yazıyı,
 * sonra diğerlerini 2 px adımlarla küçültür; hiçbiri en küçük boyutun altına inmez.
 */
function fitStack(specs: TextSpec[], width: number, available: number, gap: number) {
  let measured = specs.map((spec) => measure(spec, width, spec.preferred));
  const total = () =>
    measured.reduce((sum, item) => sum + item.height, 0) +
    gap * Math.max(0, measured.filter((item) => item.text).length - 1);
  let guard = 200;
  while (total() > available && guard-- > 0) {
    const shrinkable = measured
      .map((item, index) => ({ item, index }))
      .filter(({ item }) => item.text && item.fontSize > item.min)
      .sort((a, b) => b.item.fontSize / b.item.min - a.item.fontSize / a.item.min);
    if (shrinkable.length === 0) break;
    const { item, index } = shrinkable[0];
    measured = measured.map((current, position) =>
      position === index ? measure(item, width, Math.max(item.min, item.fontSize - 2)) : current,
    );
  }
  return { measured, height: total() };
}

// ---------------------------------------------------------------------------
// Yerleşimler
// ---------------------------------------------------------------------------

type Frame = {
  width: number;
  height: number;
  margin: number;
  /** Üst şeridin (konu etiketi, sayfa) altı. */
  contentTop: number;
  /** Alt şeridin (kulüp adı, kaynak) üstü. */
  contentBottom: number;
};

function frameFor(size: CanvasSizeId): Frame {
  const { width, height } = canvasSizes[size];
  const margin = 80;
  // Hikâye boyutunda Instagram'ın üst ve alt arayüzü için ek boşluk.
  const safeTop = size === "hikaye" ? 220 : 0;
  const safeBottom = size === "hikaye" ? 260 : 0;
  return { width, height, margin, contentTop: margin + safeTop + 80, contentBottom: height - margin - safeBottom - 70 };
}

const pct = (value: number, total: number) => Math.round((value / total) * 1000) / 10;

function place(frame: Frame, item: { x: number; y: number; w: number; h: number }) {
  return {
    x: pct(item.x, frame.width),
    y: pct(item.y, frame.height),
    w: pct(item.w, frame.width),
    h: pct(item.h, frame.height),
  };
}

function textElement(frame: Frame, item: Measured, box: { x: number; y: number; w: number }): DesignElement {
  return element({
    id: item.id,
    kind: "text",
    role: item.role,
    text: item.text,
    color: item.color,
    font: item.font,
    fontSize: item.fontSize,
    align: item.align,
    ...place(frame, { x: box.x, y: box.y, w: box.w, h: item.height }),
  });
}

function shape(
  frame: Frame,
  id: string,
  color: string,
  box: { x: number; y: number; w: number; h: number },
  opacity = 1,
): DesignElement {
  return element({
    id,
    kind: "image",
    role: "baslik",
    src: solidColorImage(color),
    opacity,
    fit: "cover",
    ...place(frame, box),
  });
}

function photo(
  frame: Frame,
  id: string,
  image: PlannedImage,
  box: { x: number; y: number; w: number; h: number },
  opacity = 1,
) {
  return element({
    id,
    kind: "image",
    role: "baslik",
    src: image.src,
    credit: image.credit,
    opacity,
    fit: "cover",
    ...place(frame, box),
  });
}

function headingFont(style: TypographyStyle, isCover: boolean): DesignFont {
  if (style === "klasik") return "display";
  if (style === "modern") return "sans";
  return isCover ? "display" : "sans";
}

function trUpper(text: string) {
  return text.toLocaleUpperCase("tr-TR");
}

type SlideContext = {
  frame: Frame;
  plan: CarouselPlan;
  slide: CarouselSlidePlan;
  index: number;
  total: number;
  image: PlannedImage | null;
  sourceName: string;
  clubLogo: ClubLogoOption | null;
  headerLogo: string | null;
};

const HEADER_LOGO_SIZE = 92;

/**
 * Üst şerit (kurum logosu) ve alt şerit (kulüp adı; kapak ve kapanışta kaynak, ara slaytlarda sayfa numarası).
 * Sağ üst köşe boş bırakılır: Instagram kendi "1/4" göstergesini oraya koyar.
 */
/** `edgeSlide`: kapak veya kapanış; bunlarda sayfa numarası yazılmaz. */
function chrome(context: SlideContext, ink: string, quiet: string, edgeSlide: boolean): DesignElement[] {
  const { frame, index, total } = context;
  const items: DesignElement[] = [];
  // Sol üstte kurum logosu; konu etiketi yazılmaz.
  if (context.headerLogo) {
    items.push(
      element({
        id: "kurum-logo",
        kind: "image",
        role: "logo",
        src: context.headerLogo,
        fit: "contain",
        ...place(frame, {
          x: frame.margin,
          y: frame.contentTop - HEADER_LOGO_SIZE - 14,
          w: HEADER_LOGO_SIZE,
          h: HEADER_LOGO_SIZE,
        }),
      }),
    );
  }

  const footer = frame.contentBottom + 28;
  // Kulüp adı ve kaynak slaytta yazılmaz (kaynak yalnızca açıklamada); ara slaytlarda sayfa numarası.
  if (!edgeSlide) {
    const page = `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
    const pageWidth = estimateWidth(page, FOOTER_SIZE, "sans", 0.12) + 8;
    items.push(
      element({
        id: "sayfa",
        kind: "text",
        role: "logo",
        text: page,
        color: quiet,
        font: "sans",
        fontSize: FOOTER_SIZE,
        align: "left",
        ...place(frame, {
          x: frame.width - frame.margin - pageWidth,
          y: footer,
          w: pageWidth,
          h: textHeight(1, FOOTER_SIZE),
        }),
      }),
    );
  }
  return items;
}

function clubLogoElement(context: SlideContext): DesignElement[] {
  const logo = context.clubLogo;
  if (!logo?.src) return [];
  const { frame } = context;
  const opacity = Math.min(1, Math.max(0.05, logo.opacity));
  const box =
    logo.position === "orta"
      ? { x: frame.width * 0.2, y: frame.height / 2 - frame.width * 0.3, w: frame.width * 0.6, h: frame.width * 0.6 }
      : { x: frame.margin, y: frame.contentBottom + 14, w: CORNER_LOGO_WIDTH, h: 52 };
  return [
    element({
      id: "kulup-logo",
      kind: "image",
      role: "logo",
      src: logo.src,
      opacity,
      fit: "contain",
      ...place(frame, box),
    }),
  ];
}

/** Metin yığınını yerleşim konumuna (üst, orta, alt) göre dikey yerleştirir. */
function stackY(frame: Frame, height: number, placement: CarouselSlidePlan["placement"], top = frame.contentTop) {
  const room = frame.contentBottom - top;
  if (placement === "ust") return top;
  if (placement === "alt") return top + Math.max(0, room - height);
  return top + Math.max(0, (room - height) / 2);
}

function stackElements(frame: Frame, stack: Measured[], x: number, y: number, width: number, gap: number) {
  const items: DesignElement[] = [];
  let cursor = y;
  for (const item of stack) {
    if (!item.text) continue;
    items.push(textElement(frame, item, { x, y: cursor, w: width }));
    cursor += item.height + gap;
  }
  return items;
}

function coverSlide(context: SlideContext): DesignElement[] {
  const { frame, plan, slide, image } = context;
  const { palette } = plan;
  const items: DesignElement[] = [];
  const width = frame.width - frame.margin * 2;
  let ink = palette.text;
  let quiet = palette.muted;

  if (image) {
    items.push(photo(frame, "foto", image, { x: 0, y: 0, w: frame.width, h: frame.height }));
    // Okunurluk perdesi: zemin renginde, yazının zeminle kontrastını koruyacak kadar koyu.
    items.push(shape(frame, "perde", palette.background, { x: 0, y: 0, w: frame.width, h: frame.height }, 0.72));
  } else {
    items.push(shape(frame, "serit", palette.accent, { x: 0, y: 0, w: 18, h: frame.height }));
  }
  ink = readableOn(palette.background, ink);
  quiet = readableOn(palette.background, quiet, 3);

  const heading: TextSpec = {
    id: "baslik",
    role: "baslik",
    text: slide.heading,
    font: headingFont(plan.typography, true),
    color: ink,
    preferred: 92,
    min: 48,
    align: "left",
  };
  const body: TextSpec = {
    id: "aciklama",
    role: "aciklama",
    text: slide.body,
    font: "sans",
    color: quiet,
    preferred: 40,
    min: 30,
    align: "left",
  };
  const gap = 28;
  const lineGap = 40;
  const available = frame.contentBottom - frame.contentTop - lineGap - 8;
  const { measured, height } = fitStack([heading, body], width, available, gap);
  const y = stackY(frame, height + lineGap, slide.placement === "orta" ? "orta" : slide.placement);
  items.push(shape(frame, "vurgu-cizgi", palette.accent, { x: frame.margin, y, w: 96, h: 8 }));
  items.push(...stackElements(frame, measured, frame.margin, y + lineGap, width, gap));
  items.push(...chrome(context, ink, quiet, true));
  return items;
}

/** Ara slaytlarda "foto" zemininde fotoğrafın kapladığı üst bölümün yüksekliği. */
function bandPhotoHeight(frame: Frame) {
  return Math.round((frame.contentBottom - frame.contentTop) * 0.42);
}

function backgroundFor(context: SlideContext, items: DesignElement[]) {
  const { frame, slide, image } = context;
  if (!image) return { top: frame.contentTop };
  if (slide.background === "yari-saydam-foto") {
    items.push(photo(frame, "foto", image, { x: 0, y: 0, w: frame.width, h: frame.height }, 0.16));
    return { top: frame.contentTop };
  }
  // "foto": üst bölümde fotoğraf, metin altında.
  const photoHeight = bandPhotoHeight(frame);
  items.push(
    photo(frame, "foto", image, {
      x: frame.margin,
      y: frame.contentTop,
      w: frame.width - frame.margin * 2,
      h: photoHeight,
    }),
  );
  return { top: frame.contentTop + photoHeight + 40 };
}

function infoSlide(context: SlideContext): DesignElement[] {
  const { frame, plan, slide, index } = context;
  const { palette } = plan;
  const items: DesignElement[] = [];
  const { top } = backgroundFor(context, items);
  const ink = readableOn(palette.background, palette.text);
  const quiet = readableOn(palette.background, palette.muted, 3);
  const accent = contrastRatio(palette.background, palette.accent) >= 3 ? palette.accent : ink;
  const width = frame.width - frame.margin * 2;
  const font = headingFont(plan.typography, false);

  const number: TextSpec = {
    id: "numara",
    role: "alt-baslik",
    text: String(index + 1).padStart(2, "0"),
    font: "display",
    color: accent,
    preferred: 96,
    min: 64,
    align: "left",
  };
  const heading: TextSpec = {
    id: "baslik",
    role: "baslik",
    text: slide.heading,
    font,
    color: ink,
    preferred: 64,
    min: 40,
    align: "left",
  };
  const body: TextSpec = {
    id: "aciklama",
    role: "aciklama",
    text: slide.body,
    font: "sans",
    color: quiet,
    preferred: 42,
    min: 30,
    align: "left",
  };
  const gap = 24;
  const available = frame.contentBottom - top;
  const { measured, height } = fitStack([number, heading, body], width, available, gap);
  const y = stackY(frame, height, slide.placement, top);
  items.push(...stackElements(frame, measured, frame.margin, y, width, gap));
  items.push(...chrome(context, ink, quiet, false));
  return items;
}

/** Kod kutusu renkleri: zeminden bağımsız, koyu editör görünümü. */
const CODE_BACKGROUND = "#0F172A";
const CODE_TEXT = "#E2E8F0";

/** Kod örneği slaytı: başlık, koyu kutuda kod, altında kısa açıklama. */
function codeSlide(context: SlideContext): DesignElement[] {
  const { frame, plan, slide } = context;
  const { palette } = plan;
  const items: DesignElement[] = [];
  const { top } = backgroundFor(context, items);
  const ink = readableOn(palette.background, palette.text);
  const quiet = readableOn(palette.background, palette.muted, 3);
  const accent = contrastRatio(palette.background, palette.accent) >= 3 ? palette.accent : ink;
  const width = frame.width - frame.margin * 2;
  const font = headingFont(plan.typography, false);

  const lines = slide.code.split("\n");
  const longest = Math.max(1, ...lines.map((line) => line.length));
  const padX = 44;
  const padY = 36;
  // Kod satırı kırılmaz: yazı boyutu en uzun satır kutuya sığacak şekilde seçilir.
  const codeSize = Math.max(22, Math.min(40, Math.floor((width - padX * 2) / (longest * MONO_WIDTH * 1.06))));
  const codeHeight = textHeight(lines.length, codeSize);
  const boxHeight = codeHeight + padY * 2;

  const heading: TextSpec = {
    id: "baslik",
    role: "baslik",
    text: slide.heading,
    font,
    color: ink,
    preferred: 56,
    min: 36,
    align: "left",
  };
  const body: TextSpec = {
    id: "aciklama",
    role: "aciklama",
    text: slide.body,
    font: "sans",
    color: quiet,
    preferred: 36,
    min: 26,
    align: "left",
  };
  const gap = 28;
  const available = frame.contentBottom - top - boxHeight - gap * 2;
  const headingFit = fitStack([heading], width, Math.max(80, available * 0.45), gap).measured[0];
  const bodyFit = fitStack([body], width, Math.max(60, available - headingFit.height), gap).measured[0];
  const total = headingFit.height + gap + boxHeight + (bodyFit.text ? gap + bodyFit.height : 0);
  let y = stackY(frame, total, slide.placement, top);

  items.push(...stackElements(frame, [headingFit], frame.margin, y, width, gap));
  y += headingFit.height + gap;
  items.push(shape(frame, "kod-kutu", CODE_BACKGROUND, { x: frame.margin, y, w: width, h: boxHeight }));
  items.push(shape(frame, "kod-serit", accent, { x: frame.margin, y, w: 8, h: boxHeight }));
  items.push(
    element({
      id: "kod",
      kind: "text",
      role: "aciklama",
      text: slide.code,
      color: CODE_TEXT,
      font: "mono",
      fontSize: codeSize,
      align: "left",
      ...place(frame, { x: frame.margin + padX, y: y + padY, w: width - padX * 2 + 8, h: codeHeight }),
    }),
  );
  y += boxHeight + gap;
  if (bodyFit.text) items.push(...stackElements(frame, [bodyFit], frame.margin, y, width, gap));
  items.push(...chrome(context, ink, quiet, false));
  return items;
}

function highlightSlide(context: SlideContext): DesignElement[] {
  const { frame, plan, slide } = context;
  const { palette } = plan;
  const items: DesignElement[] = [];
  const { top } = backgroundFor(context, items);
  const ink = readableOn(palette.background, palette.text);
  const quiet = readableOn(palette.background, palette.muted, 3);
  const accent = contrastRatio(palette.background, palette.accent) >= 3 ? palette.accent : ink;
  const width = frame.width - frame.margin * 2;

  const highlight: TextSpec = {
    id: "vurgu",
    role: "alt-baslik",
    text: slide.highlight,
    font: "display",
    color: accent,
    preferred: 200,
    min: 96,
    align: "left",
  };
  const heading: TextSpec = {
    id: "baslik",
    role: "baslik",
    text: slide.heading,
    font: headingFont(plan.typography, false),
    color: ink,
    preferred: 56,
    min: 40,
    align: "left",
  };
  const body: TextSpec = {
    id: "aciklama",
    role: "aciklama",
    text: slide.body,
    font: "sans",
    color: quiet,
    preferred: 40,
    min: 30,
    align: "left",
  };
  const gap = 24;
  const { measured, height } = fitStack([highlight, heading, body], width, frame.contentBottom - top, gap);
  const y = stackY(frame, height, slide.placement, top);
  items.push(...stackElements(frame, measured, frame.margin, y, width, gap));
  items.push(...chrome(context, ink, quiet, false));
  return items;
}

function quoteSlide(context: SlideContext): DesignElement[] {
  const { frame, plan, slide } = context;
  const { palette } = plan;
  const items: DesignElement[] = [];
  const { top } = backgroundFor(context, items);
  const ink = readableOn(palette.background, palette.text);
  const quiet = readableOn(palette.background, palette.muted, 3);
  const accent = contrastRatio(palette.background, palette.accent) >= 3 ? palette.accent : ink;
  const width = frame.width - frame.margin * 2;

  const mark: TextSpec = {
    id: "tirnak",
    role: "alt-baslik",
    text: "“",
    font: "display",
    color: accent,
    preferred: 180,
    min: 120,
    align: "left",
  };
  // Alıntı yerleşiminde açıklama büyük serif yazılır; başlık küçük bir üst satırdır.
  const kicker: TextSpec = {
    id: "baslik",
    role: "baslik",
    text: trUpper(slide.heading),
    font: "sans",
    color: quiet,
    preferred: 26,
    min: 22,
    align: "left",
    letterSpacingEm: 0,
  };
  const quote: TextSpec = {
    id: "aciklama",
    role: "aciklama",
    text: slide.body || slide.heading,
    font: "display",
    color: ink,
    preferred: 56,
    min: 36,
    align: "left",
  };
  const gap = 16;
  const { measured, height } = fitStack([mark, quote, kicker], width, frame.contentBottom - top, gap);
  const y = stackY(frame, height, slide.placement, top);
  items.push(...stackElements(frame, measured, frame.margin, y, width, gap));
  items.push(...chrome(context, ink, quiet, false));
  return items;
}

/** Kapanış slaytındaki takip çağrısı: kalp, davet metni, Instagram tarzı "Takip et" butonu ve hesap adı. */
const FOLLOW_TEXT = "Daha fazlası için kulüp sayfamızı takip et";
const FOLLOW_BUTTON = "Takip et";
const INSTAGRAM_BLUE = "#0095F6";
const INSTAGRAM_RED = "#ED4956";

function followCall(frame: Frame, bottom: number, quiet: string, ink: string, handle: string) {
  const heart = 68;
  const textSize = 34;
  const button = { w: 300, h: 84 };
  const buttonText = 36;
  const handleSize = 28;
  const gaps = [22, 26, 18];
  const height = heart + gaps[0] + textHeight(1, textSize) + gaps[1] + button.h + gaps[2] + textHeight(1, handleSize);
  let y = bottom - height;
  const center = frame.width / 2;
  const items: DesignElement[] = [];
  items.push(
    element({
      id: "kalp",
      kind: "image",
      role: "baslik",
      src: heartImage(INSTAGRAM_RED),
      fit: "contain",
      ...place(frame, { x: center - heart / 2, y, w: heart, h: heart }),
    }),
  );
  y += heart + gaps[0];
  const textWidth = Math.min(frame.width - frame.margin * 2, estimateWidth(FOLLOW_TEXT, textSize, "sans") + 16);
  items.push(
    element({
      id: "takip-yazi",
      kind: "text",
      role: "aciklama",
      text: FOLLOW_TEXT,
      color: ink,
      font: "sans",
      fontSize: textSize,
      align: "center",
      ...place(frame, { x: center - textWidth / 2, y, w: textWidth, h: textHeight(1, textSize) }),
    }),
  );
  y += textHeight(1, textSize) + gaps[1];
  items.push(shape(frame, "takip-buton", INSTAGRAM_BLUE, { x: center - button.w / 2, y, w: button.w, h: button.h }));
  items.push(
    element({
      id: "takip-buton-yazi",
      kind: "text",
      role: "baslik",
      text: FOLLOW_BUTTON,
      color: "#FFFFFF",
      font: "sans",
      fontSize: buttonText,
      align: "center",
      ...place(frame, {
        x: center - button.w / 2,
        y: y + (button.h - textHeight(1, buttonText)) / 2,
        w: button.w,
        h: textHeight(1, buttonText),
      }),
    }),
  );
  y += button.h + gaps[2];
  const handleText = `@${handle}`;
  const handleWidth = estimateWidth(handleText, handleSize, "sans") + 16;
  items.push(
    element({
      id: "hesap",
      kind: "text",
      role: "aciklama",
      text: handleText,
      color: quiet,
      font: "sans",
      fontSize: handleSize,
      align: "center",
      ...place(frame, { x: center - handleWidth / 2, y, w: handleWidth, h: textHeight(1, handleSize) }),
    }),
  );
  return { items, height };
}

function closingSlide(context: SlideContext): DesignElement[] {
  const { frame, plan, slide } = context;
  const { palette } = plan;
  const items: DesignElement[] = [];
  const { top } = backgroundFor(context, items);
  const ink = readableOn(palette.background, palette.text);
  const quiet = readableOn(palette.background, palette.muted, 3);
  const width = frame.width - frame.margin * 2;

  const follow = followCall(frame, frame.contentBottom, quiet, ink, INSTAGRAM_HANDLE);
  const bottom = frame.contentBottom - follow.height - 56;

  const heading: TextSpec = {
    id: "baslik",
    role: "baslik",
    text: slide.heading,
    font: headingFont(plan.typography, true),
    color: ink,
    preferred: 64,
    min: 40,
    align: "center",
  };
  const body: TextSpec = {
    id: "aciklama",
    role: "aciklama",
    text: slide.body,
    font: "sans",
    color: quiet,
    preferred: 36,
    min: 28,
    align: "center",
  };
  const gap = 24;
  const lineGap = 40;
  const { measured, height } = fitStack([heading, body], width, bottom - top - lineGap, gap);
  // Metin, takip bölümünün üstündeki alanın ortasında durur.
  const room = bottom - top;
  const y = top + Math.max(0, (room - (height + lineGap)) / 2);
  items.push(shape(frame, "vurgu-cizgi", palette.accent, { x: frame.width / 2 - 48, y, w: 96, h: 8 }));
  items.push(...stackElements(frame, measured, frame.margin, y + lineGap, width, gap));
  items.push(...follow.items);
  items.push(...chrome(context, ink, quiet, true));
  return items;
}

const builders = {
  kapak: coverSlide,
  bilgi: infoSlide,
  vurgu: highlightSlide,
  alinti: quoteSlide,
  kod: codeSlide,
  kapanis: closingSlide,
} as const;

/** Planı editörde açılabilir slaytlara çevirir. */
export function buildPlannedSlides(plan: CarouselPlan, options: BuildOptions): SlideDesign[] {
  const frame = frameFor(options.size);
  const total = plan.slides.length;
  return plan.slides.map((slide, index) => {
    const image = slide.background !== "renk" ? (options.images?.[index] ?? null) : null;
    const context: SlideContext = {
      frame,
      plan,
      slide,
      index,
      total,
      image: image?.src ? image : null,
      sourceName: options.sourceName ?? "",
      clubLogo: options.clubLogo ?? null,
      headerLogo: options.headerLogo ?? null,
    };
    const elements = builders[slide.layout](context);
    // Kulüp logosu filigranı zemin katmanlarının (fotoğraf, perde, şerit) hemen üstüne, köşe logosu en öne.
    const logo = clubLogoElement(context);
    const groundCount = elements.findIndex((item) => !["foto", "perde", "serit"].includes(item.id));
    const split = groundCount === -1 ? elements.length : groundCount;
    const ordered =
      options.clubLogo?.position === "orta"
        ? [...elements.slice(0, split), ...logo, ...elements.slice(split)]
        : [...elements, ...logo];
    return describeSlide({ size: options.size, background: plan.palette.background, elements: ordered.slice(0, 12) });
  });
}
