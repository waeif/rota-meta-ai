export const canvasSizes = {
  kare: { width: 1080, height: 1080, label: "Kare", detail: "1080×1080" },
  dikey: { width: 1080, height: 1350, label: "Dikey", detail: "1080×1350" },
  hikaye: { width: 1080, height: 1920, label: "Hikâye", detail: "1080×1920" },
} as const;

export type CanvasSizeId = keyof typeof canvasSizes;

export const designTemplates = [
  { id: "sade", label: "Sade" },
  { id: "koyu", label: "Koyu" },
  { id: "fotograf", label: "Fotoğraflı" },
  { id: "alinti", label: "Alıntı" },
] as const;

export type TemplateId = (typeof designTemplates)[number]["id"];

export const textRoles = ["baslik", "alt-baslik", "aciklama", "logo"] as const;
export type TextRole = (typeof textRoles)[number];

export const textRoleLabels: Record<TextRole, string> = {
  baslik: "Başlık",
  "alt-baslik": "Alt başlık",
  aciklama: "Açıklama",
  logo: "Logo",
};

/** "mono": kod örnekleri için (Geist Mono); satır ve girinti olduğu gibi korunur. */
export type DesignFont = "display" | "sans" | "mono";

export type DesignElement = {
  id: string;
  kind: "text" | "image";
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  color: string;
  font: DesignFont;
  fontSize: number;
  align: "left" | "center";
  role: TextRole;
  src: string;
  /** 1 = sığdır, büyüdükçe fotoğraf tuvalin içinde yakınlaşır. */
  scale: number;
  focusX: number;
  focusY: number;
  /** Stok görsellerde lisans gereği gösterilecek atıf metni; kendi yüklenen fotoğrafta boş. */
  credit: string;
  /** Görselin görünürlüğü: 1 tam, 0.05 neredeyse görünmez (yarı saydam arka plan için). */
  opacity: number;
  /** `cover` kutuyu doldurur (kırpar), `contain` görseli kırpmadan kutuya sığdırır (logolar için). */
  fit: ImageFit;
};

export type ImageFit = "cover" | "contain";

export const MIN_IMAGE_OPACITY = 0.05;
/** Kayıtta kabul edilen görsel biçimleri; saydam logolar PNG kalır. */
export const IMAGE_DATA_PREFIXES = ["data:image/jpeg;base64,", "data:image/png;base64,"] as const;

export function isDesignImageSrc(src: string) {
  return IMAGE_DATA_PREFIXES.some((prefix) => src.startsWith(prefix));
}

export type SlideDesign = {
  size: CanvasSizeId;
  background: string;
  elements: DesignElement[];
  title: string;
  body: string;
};

const MAX_SLIDES = 10;
const MAX_ELEMENTS = 12;
const MAX_TEXT = 400;
const MAX_SRC = 500_000;
const MAX_CREDIT = 300;

const swatchFallback = "#F7F4EF";

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function clip(text: string, max: number) {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}

function colorOf(value: unknown, fallback: string) {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value.toUpperCase() : fallback;
}

/** Eksik alanları varsayılanlarla dolduran öğe oluşturucu (carousel düzeni de kullanır). */
export function element(input: Partial<DesignElement> & Pick<DesignElement, "id" | "kind" | "role">): DesignElement {
  return {
    id: input.id,
    kind: input.kind,
    x: input.x ?? 8,
    y: input.y ?? 8,
    w: input.w ?? 84,
    h: input.h ?? 20,
    text: input.text ?? "",
    color: input.color ?? "#4B382D",
    font: input.font ?? "display",
    fontSize: input.fontSize ?? 48,
    align: input.align ?? "left",
    role: input.role,
    src: input.src ?? "",
    scale: input.scale ?? 1,
    focusX: input.focusX ?? 50,
    focusY: input.focusY ?? 50,
    credit: input.kind === "image" ? (input.credit ?? "") : "",
    opacity: input.kind === "image" ? clamp(input.opacity ?? 1, MIN_IMAGE_OPACITY, 1) : 1,
    fit: input.kind === "image" && input.fit === "contain" ? "contain" : "cover",
  };
}

function textBlock(
  id: string,
  role: TextRole,
  text: string,
  box: {
    x: number;
    y: number;
    w: number;
    h: number;
    fontSize: number;
    color: string;
    font?: DesignFont;
    align?: "left" | "center";
  },
) {
  return element({
    id,
    kind: "text",
    role,
    text,
    ...box,
    font: box.font ?? (role === "logo" || role === "aciklama" ? "sans" : "display"),
    align: box.align ?? "center",
  });
}

export function createSlide(
  template: TemplateId,
  size: CanvasSizeId,
  heading: string,
  detail: string,
  imageSrc = "",
  imageCredit = "",
): SlideDesign {
  const title = clip(heading || "Başlık buraya", 180);
  const body = clip(detail, 320);
  const logo = textBlock("logo", "logo", "ROTA META KARİYER", {
    x: 8,
    y: 6,
    w: 84,
    h: 5,
    fontSize: 22,
    color: template === "koyu" ? "#D9C7B5" : "#8B654A",
    font: "sans",
  });

  let background = "#F7F4EF";
  let elements: DesignElement[] = [];

  if (template === "koyu") {
    background = "#4B382D";
    elements = [
      logo,
      textBlock("baslik", "baslik", title, {
        x: 8,
        y: 28,
        w: 84,
        h: 28,
        fontSize: 68,
        color: "#F7F4EF",
      }),
      textBlock("aciklama", "aciklama", body || "Kısa bir açıklama ekle.", {
        x: 12,
        y: 62,
        w: 76,
        h: 22,
        fontSize: 30,
        color: "#E7D9CC",
      }),
    ];
  } else if (template === "fotograf") {
    elements = [
      element({
        id: "foto",
        kind: "image",
        role: "baslik",
        x: 0,
        y: 0,
        w: 100,
        h: 62,
        src: imageSrc,
        credit: imageCredit,
      }),
      textBlock("logo", "logo", "ROTA META KARİYER", {
        x: 8,
        y: 66,
        w: 84,
        h: 4,
        fontSize: 18,
        color: "#8B654A",
        font: "sans",
      }),
      textBlock("baslik", "baslik", title, {
        x: 8,
        y: 72,
        w: 84,
        h: 22,
        fontSize: 52,
        color: "#4B382D",
      }),
    ];
  } else if (template === "alinti") {
    background = "#EFE6DB";
    elements = [
      logo,
      textBlock("baslik", "baslik", title, {
        x: 10,
        y: 24,
        w: 80,
        h: 36,
        fontSize: 56,
        color: "#4B382D",
      }),
      textBlock("aciklama", "aciklama", body || "Kaynak", {
        x: 12,
        y: 68,
        w: 76,
        h: 14,
        fontSize: 26,
        color: "#8B654A",
      }),
    ];
  } else {
    elements = [
      logo,
      textBlock("baslik", "baslik", title, {
        x: 8,
        y: 26,
        w: 84,
        h: 26,
        fontSize: 64,
        color: "#4B382D",
      }),
      textBlock("alt-baslik", "alt-baslik", "Alt başlık", {
        x: 12,
        y: 54,
        w: 76,
        h: 8,
        fontSize: 30,
        color: "#8B654A",
        font: "sans",
      }),
      textBlock("aciklama", "aciklama", body || "Açıklama metnini buraya yaz.", {
        x: 12,
        y: 66,
        w: 76,
        h: 20,
        fontSize: 28,
        color: "#4B382D",
      }),
    ];
  }

  return describeSlide({ size, background, elements });
}

export function describeSlide(
  slide: Omit<SlideDesign, "title" | "body"> & Partial<Pick<SlideDesign, "title" | "body">>,
): SlideDesign {
  const title =
    slide.elements.find((item) => item.kind === "text" && item.role === "baslik")?.text ?? slide.title ?? "";
  const body =
    slide.elements.find((item) => item.kind === "text" && item.role === "aciklama")?.text ??
    slide.elements.find((item) => item.kind === "text" && item.role === "alt-baslik")?.text ??
    "";
  return {
    size: slide.size,
    background: slide.background,
    elements: slide.elements,
    title: clip(title, 200),
    body: clip(body, 500),
  };
}

const roleDefaults: Record<TextRole, Pick<DesignElement, "x" | "y" | "w" | "h" | "fontSize" | "font" | "color">> = {
  baslik: {
    x: 8,
    y: 30,
    w: 84,
    h: 22,
    fontSize: 60,
    font: "display",
    color: "#4B382D",
  },
  "alt-baslik": {
    x: 8,
    y: 54,
    w: 84,
    h: 10,
    fontSize: 32,
    font: "sans",
    color: "#8B654A",
  },
  aciklama: {
    x: 8,
    y: 66,
    w: 84,
    h: 18,
    fontSize: 28,
    font: "sans",
    color: "#4B382D",
  },
  logo: {
    x: 8,
    y: 6,
    w: 84,
    h: 6,
    fontSize: 20,
    font: "sans",
    color: "#8B654A",
  },
};

export function createTextElement(role: TextRole): DesignElement {
  const defaults = roleDefaults[role];
  return element({
    id: crypto.randomUUID(),
    kind: "text",
    role,
    text: role === "logo" ? "ROTA META KARİYER" : textRoleLabels[role],
    align: "center",
    ...defaults,
  });
}

export function createImageElement(src = "", credit = ""): DesignElement {
  return element({
    id: crypto.randomUUID(),
    kind: "image",
    role: "baslik",
    x: 6,
    y: 12,
    w: 88,
    h: 52,
    src,
    credit,
  });
}

/** Görseli tüm tuvale yayar, en arkaya alır ve (tam görünürse) yarı saydam yapar. */
export function asBackground(slide: SlideDesign, id: string): SlideDesign {
  const target = slide.elements.find((item) => item.id === id && item.kind === "image");
  if (!target) return slide;
  const background: DesignElement = {
    ...target,
    x: 0,
    y: 0,
    w: 100,
    h: 100,
    opacity: target.opacity >= 1 ? 0.2 : target.opacity,
  };
  return describeSlide({
    ...slide,
    elements: [background, ...slide.elements.filter((item) => item.id !== id)],
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeElement(value: unknown, index: number, usedIds: Set<string>): DesignElement | null {
  if (!isRecord(value)) return null;
  const kind = value.kind === "image" ? "image" : value.kind === "text" ? "text" : null;
  if (!kind) return null;

  const src = typeof value.src === "string" ? value.src : "";
  if (kind === "image" && src && !(isDesignImageSrc(src) && src.length <= MAX_SRC)) return null;

  let id = typeof value.id === "string" && /^[a-zA-Z0-9-]{1,40}$/.test(value.id) ? value.id : `e${index}`;
  while (usedIds.has(id)) id = `${id}-${index}`;
  usedIds.add(id);

  const role = textRoles.includes(value.role as TextRole) ? (value.role as TextRole) : "baslik";
  return element({
    id,
    kind,
    role,
    x: clamp(typeof value.x === "number" ? value.x : 0, 0, 100),
    y: clamp(typeof value.y === "number" ? value.y : 0, 0, 100),
    // İnce çizgi ve şeritler (carousel düzeni) için küçük boyutlara izin verilir.
    w: clamp(typeof value.w === "number" ? value.w : 30, 0.5, 100),
    h: clamp(typeof value.h === "number" ? value.h : 12, 0.5, 100),
    text: clip(typeof value.text === "string" ? value.text : "", MAX_TEXT),
    color: colorOf(value.color, "#4B382D"),
    font: value.font === "sans" || value.font === "mono" ? value.font : "display",
    fontSize: clamp(Math.round(typeof value.fontSize === "number" ? value.fontSize : 32), 12, 160),
    align: value.align === "left" ? "left" : "center",
    src: kind === "image" ? src : "",
    scale: clamp(typeof value.scale === "number" ? value.scale : 1, 1, 3),
    focusX: clamp(typeof value.focusX === "number" ? value.focusX : 50, 0, 100),
    focusY: clamp(typeof value.focusY === "number" ? value.focusY : 50, 0, 100),
    credit: kind === "image" && src && typeof value.credit === "string" ? clip(value.credit, MAX_CREDIT) : "",
    opacity: typeof value.opacity === "number" && Number.isFinite(value.opacity) ? value.opacity : 1,
    fit: value.fit === "contain" ? "contain" : "cover",
  });
}

function normalizeSlide(value: unknown): SlideDesign | null {
  if (!isRecord(value) || !Array.isArray(value.elements)) return null;
  const usedIds = new Set<string>();
  const elements = value.elements.slice(0, MAX_ELEMENTS).flatMap((item, index) => {
    const parsed = normalizeElement(item, index, usedIds);
    return parsed ? [parsed] : [];
  });
  if (elements.length !== Math.min(value.elements.length, MAX_ELEMENTS)) return null;
  const size = value.size === "kare" || value.size === "hikaye" || value.size === "dikey" ? value.size : "dikey";
  return describeSlide({
    size,
    background: colorOf(value.background, swatchFallback),
    elements,
  });
}

export function parseStoredSlides(value: unknown): SlideDesign[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    const slide = normalizeSlide(item);
    return slide ? [slide] : [];
  });
}

/** Kayıt öncesi tasarımı doğrular; hatalı ya da fazla büyük fotoğrafları reddeder. */
export function slidesForSave(value: unknown): { slides: SlideDesign[] } | { error: string } {
  if (!Array.isArray(value) || value.length === 0) return { error: "Tasarım eksik." };
  if (value.length > MAX_SLIDES) return { error: "En fazla 10 slayt olabilir." };

  const slides: SlideDesign[] = [];
  for (const item of value) {
    if (isRecord(item) && Array.isArray(item.elements) && item.elements.length > MAX_ELEMENTS) {
      return { error: "Bir slaytta en fazla 12 öğe olabilir." };
    }
    const slide = normalizeSlide(item);
    if (!slide)
      return {
        error: "Tasarım kaydedilemedi. Fotoğraf JPG veya PNG olmalı ve çok büyük olmamalı.",
      };
    slides.push(slide);
  }

  const sizes = new Set(slides.map((slide) => slide.size));
  if (sizes.size > 1) return { error: "Carousel slaytlarının boyutu aynı olmalı." };
  return { slides };
}
