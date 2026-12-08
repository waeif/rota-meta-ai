import { canvasSizes, type DesignElement, type DesignFont, type SlideDesign } from "@/lib/posts/design";

function primaryFont(font: DesignFont) {
  const variable =
    font === "display" ? "--font-newsreader" : font === "mono" ? "--font-geist-mono" : "--font-geist-sans";
  const raw = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  const name = raw
    .split(",")[0]
    ?.trim()
    .replace(/^['"]|['"]$/g, "");
  return name || (font === "display" ? "Georgia" : font === "mono" ? "monospace" : "sans-serif");
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let line = words[0] ?? "";
    for (const word of words.slice(1)) {
      const next = `${line} ${word}`;
      if (ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    lines.push(line);
  }
  return lines;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Görsel okunamadı"));
    image.src = src;
  });
}

function drawImage(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement,
  item: DesignElement,
  canvasWidth: number,
  canvasHeight: number,
) {
  const boxX = (item.x / 100) * canvasWidth;
  const boxY = (item.y / 100) * canvasHeight;
  const boxW = (item.w / 100) * canvasWidth;
  const boxH = (item.h / 100) * canvasHeight;
  const imageRatio = image.width / image.height;
  const boxRatio = boxW / boxH;
  let drawW: number;
  let drawH: number;
  // `cover` kutuyu doldurur (taşan kırpılır), `contain` görseli kırpmadan kutuya sığdırır.
  const wider = imageRatio > boxRatio;
  const matchWidth = item.fit === "contain" ? wider : !wider;
  if (matchWidth) {
    drawW = boxW;
    drawH = boxW / imageRatio;
  } else {
    drawH = boxH;
    drawW = boxH * imageRatio;
  }
  let dx = boxX - (drawW - boxW) * (item.focusX / 100);
  let dy = boxY - (drawH - boxH) * (item.focusY / 100);
  const originX = boxX + boxW / 2;
  const originY = boxY + boxH / 2;
  dx = originX + (dx - originX) * item.scale;
  dy = originY + (dy - originY) * item.scale;
  drawW *= item.scale;
  drawH *= item.scale;

  ctx.save();
  ctx.beginPath();
  ctx.rect(boxX, boxY, boxW, boxH);
  ctx.clip();
  ctx.globalAlpha = item.opacity;
  ctx.drawImage(image, dx, dy, drawW, drawH);
  ctx.restore();
}

function drawText(ctx: CanvasRenderingContext2D, item: DesignElement, canvasWidth: number, canvasHeight: number) {
  const boxX = (item.x / 100) * canvasWidth;
  const boxY = (item.y / 100) * canvasHeight;
  const boxW = (item.w / 100) * canvasWidth;
  const boxH = (item.h / 100) * canvasHeight;
  const family = primaryFont(item.font);
  const weight = item.font === "display" ? 500 : 400;
  ctx.save();
  ctx.beginPath();
  ctx.rect(boxX, boxY, boxW, boxH);
  ctx.clip();
  ctx.fillStyle = item.color;
  ctx.font = `${weight} ${item.fontSize}px "${family}"`;
  ctx.textAlign = item.align;
  ctx.textBaseline = "top";
  if (item.role === "logo") ctx.letterSpacing = "0.12em";
  // Kod satırları olduğu gibi çizilir (girinti korunur, kırılmaz).
  const lines = item.font === "mono" ? item.text.split("\n") : wrapLines(ctx, item.text, boxW);
  const lineHeight = item.fontSize * 1.2;
  lines.forEach((line, index) => {
    const y = boxY + index * lineHeight;
    if (y > boxY + boxH) return;
    ctx.fillText(line, item.align === "center" ? boxX + boxW / 2 : boxX, y);
  });
  ctx.restore();
}

/** Slaytı tam çözünürlükte bir tuvale çizer. */
async function renderSlide(slide: SlideDesign) {
  const { width, height } = canvasSizes[slide.size];
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Tuval oluşturulamadı");

  ctx.fillStyle = slide.background;
  ctx.fillRect(0, 0, width, height);

  for (const item of slide.elements) {
    if (item.kind === "image" && item.src) drawImage(ctx, await loadImage(item.src), item, width, height);
    else if (item.kind === "text" && item.text) drawText(ctx, item, width, height);
  }
  return canvas;
}

/** Instagram'a yüklenecek tam çözünürlüklü JPEG (data URL). Instagram yalnızca JPEG kabul eder. */
export async function slideToJpeg(slide: SlideDesign) {
  const canvas = await renderSlide(slide);
  return canvas.toDataURL("image/jpeg", 0.92);
}

/** Slaytı tam çözünürlükte PNG olarak indirir. */
export async function downloadSlide(slide: SlideDesign, filename: string) {
  const canvas = await renderSlide(slide);

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = filename;
  link.click();
}

const MAX_IMAGE_DATA = 480_000;

/** Görselde saydam piksel var mı? (Logolar gibi PNG'lerde saydamlık korunur.) */
function hasTransparency(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const { data } = ctx.getImageData(0, 0, width, height);
  for (let index = 3; index < data.length; index += 16) {
    if (data[index] < 250) return true;
  }
  return false;
}

/**
 * Yüklenen görseli kayda sığacak boyuta getirir: saydamlığı olan görseller (logo gibi) PNG,
 * diğerleri JPEG olur. Sonuç en fazla yaklaşık 480.000 karakterlik bir data URL'dir.
 */
export function readDesignImage(file: Blob) {
  return prepareImage(file, 1280, MAX_IMAGE_DATA);
}

/**
 * Carousel'de her slayta eklenecek kulüp logosu: küçük tutulur (en fazla 360 px, ~120 KB),
 * çünkü aynı görsel her slaytta yeniden kaydedilir.
 */
export async function readLogoImage(source: Blob | string) {
  if (typeof source === "string" && !source.startsWith("data:image/")) throw new Error("Logo okunamadı.");
  const blob = typeof source === "string" ? await (await fetch(source)).blob() : source;
  return prepareImage(blob, 360, 120_000);
}

/**
 * Tek renkli, şeffaf zeminli bir logoyu (ör. beyaz kurum logosu) verilen renge boyar.
 * Dosya yoksa veya okunamazsa null döner; carousel logosuz üretilir.
 */
export async function tintLogo(url: string, color: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const bitmap = await createImageBitmap(await response.blob());
    try {
      const side = 240;
      const fitted = Math.min(1, side / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * fitted));
      canvas.height = Math.max(1, Math.round(bitmap.height * fitted));
      const ctx: CanvasRenderingContext2D | null = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      // Yalnızca logonun dolu piksellerini boyar, şeffaflığı korur.
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      return canvas.toDataURL("image/png");
    } finally {
      bitmap.close();
    }
  } catch {
    return null;
  }
}

/** Görsel havuzuna yüklenecek, daha yüksek çözünürlüklü kopya (en fazla ~2,5 MB data URL). */
export function readPoolImage(file: Blob) {
  return prepareImage(file, 1600, 2_500_000);
}

async function prepareImage(file: Blob, startSide: number, maxData: number) {
  if (!file.type.startsWith("image/")) throw new Error("Yalnızca görsel yükleyebilirsin.");
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error("Bu görsel okunamadı. JPG veya PNG dene.");

  try {
    let maxSide = startSide;
    let quality = 0.82;
    let transparent: boolean | null = null;
    for (let attempt = 0; attempt < 8; attempt++) {
      const fitted = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * fitted));
      canvas.height = Math.max(1, Math.round(bitmap.height * fitted));
      const ctx: CanvasRenderingContext2D | null = canvas.getContext("2d", {
        willReadFrequently: transparent === null,
      });
      if (!ctx) throw new Error("Görsel hazırlanamadı.");
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      if (transparent === null)
        transparent = file.type !== "image/jpeg" && hasTransparency(ctx, canvas.width, canvas.height);

      if (transparent) {
        const data = canvas.toDataURL("image/png");
        if (data.length <= maxData) return data;
        maxSide = Math.round(maxSide * 0.8);
        continue;
      }
      const data = canvas.toDataURL("image/jpeg", quality);
      if (data.length <= maxData) return data;
      quality -= 0.1;
      maxSide = Math.round(maxSide * 0.75);
    }
    throw new Error("Görsel çok büyük. Daha küçük bir görsel dene.");
  } finally {
    bitmap.close();
  }
}
