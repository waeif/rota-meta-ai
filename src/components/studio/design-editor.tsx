"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type DragEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import {
  asBackground,
  canvasSizes,
  createImageElement,
  createSlide,
  createTextElement,
  describeSlide,
  designTemplates,
  parseStoredSlides,
  textRoleLabels,
  textRoles,
  type CanvasSizeId,
  type DesignElement,
  type SlideDesign,
  type TemplateId,
  type TextRole,
} from "@/lib/posts/design";
import type { PostFormat } from "@/lib/posts/types";
import { buttonStyles } from "@/components/ui/button";
import { compactSelectStyles, inputStyles } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { DesignStage } from "./design-stage";
import { downloadSlide, readDesignImage } from "./download-slide";
import { PoolImagePicker } from "./pool-image-picker";
import { StockImagePicker } from "./stock-image-picker";

const swatches = ["#F7F4EF", "#FFFFFF", "#EFE6DB", "#D9C7B5", "#8B654A", "#4B382D", "#1F1A17"];
const TEMPLATE_KEY = "rota-slide-templates";

type SavedTemplate = { id: string; name: string; slide: SlideDesign };

let templateSnapshot = "[]";
const templateListeners = new Set<() => void>();

function subscribeTemplates(listener: () => void) {
  templateListeners.add(listener);
  if (templateListeners.size === 1) {
    queueMicrotask(() => {
      try {
        templateSnapshot = localStorage.getItem(TEMPLATE_KEY) ?? "[]";
      } catch {
        templateSnapshot = "[]";
      }
      templateListeners.forEach((item) => item());
    });
  }
  return () => templateListeners.delete(listener);
}

function publishTemplates(raw: string) {
  localStorage.setItem(TEMPLATE_KEY, raw);
  templateSnapshot = raw;
  templateListeners.forEach((listener) => listener());
}

function parseTemplates(raw: string): SavedTemplate[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const record = item as {
          id?: unknown;
          name?: unknown;
          slide?: unknown;
        };
        const name = typeof record.name === "string" ? record.name.trim().slice(0, 40) : "";
        const id = typeof record.id === "string" ? record.id : "";
        const slide = parseStoredSlides([record.slide])[0];
        if (!name || !id || !slide) return [];
        return [{ id, name, slide }];
      })
      .slice(0, 8);
  } catch {
    return [];
  }
}

/** Carousel düzeninin yardımcı öğeleri (bkz. carousel-layout.ts) listede kendi adlarıyla görünür. */
const namedElements: Record<string, string> = {
  perde: "Okunurluk perdesi",
  serit: "Vurgu şeridi",
  "vurgu-cizgi": "Vurgu çizgisi",
  "kulup-logo": "Kulüp logosu",
  "kurum-logo": "Üniversite logosu",
  kalp: "Kalp",
  "takip-yazi": "Takip yazısı",
  "takip-buton": "Takip butonu",
  "takip-buton-yazi": "Buton yazısı",
  hesap: "Hesap adı",
  kod: "Kod",
  "kod-kutu": "Kod kutusu",
  "kod-serit": "Kod şeridi",
  konu: "Konu etiketi",
  sayfa: "Sayfa numarası",
  kaynak: "Kaynak",
  numara: "Numara",
  vurgu: "Öne çıkan bilgi",
  tirnak: "Tırnak işareti",
};

function elementLabel(element: DesignElement) {
  const named = namedElements[element.id];
  if (named) return named;
  return element.kind === "image" ? "Fotoğraf" : textRoleLabels[element.role];
}

type DesignEditorProps = {
  slides: SlideDesign[];
  index: number;
  format: PostFormat;
  onSlides: (slides: SlideDesign[]) => void;
  onIndex: (index: number) => void;
  onFormat: (format: PostFormat) => void;
  /**
   * Görsel atfı değiştiğinde çağrılır: `credit` yeni stok görselin atfı (yoksa boş),
   * `previous` değiştirilen görselin eski atfı (açıklamadan kaldırılması için).
   */
  onCredit?: (credit: string, previous?: string) => void;
};

function Pill({ active, children, onClick }: { active?: boolean; children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "h-8 rounded-full border px-3 text-xs font-medium",
        active ? "border-accent bg-accent text-white" : "border-line bg-surface text-ink hover:bg-subtle",
      )}
    >
      {children}
    </button>
  );
}

function Slider({
  label,
  min,
  max,
  step,
  value,
  suffix,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  suffix: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-center justify-between text-xs font-medium text-ink">
        {label}
        <span className="tabular-nums text-muted">{suffix}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="mt-1 w-full accent-[#8b654a]"
      />
    </label>
  );
}

/** Dışına tıklayınca ya da Esc ile kapanan küçük açılır panel. */
function Popover({
  label,
  children,
  align = "start",
}: {
  label: string;
  children: ReactNode;
  align?: "start" | "end";
}) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    const close = (event: Event) => {
      const details = ref.current;
      if (!details?.open) return;
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !details.contains(event.target as Node)) {
        details.open = false;
      }
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  return (
    <details ref={ref} className="relative">
      <summary
        className={buttonStyles({
          variant: "secondary",
          size: "sm",
          className: "cursor-pointer list-none [&::-webkit-details-marker]:hidden",
        })}
      >
        {label}
        <Icon name="chevron-down" className="size-3.5 text-muted" />
      </summary>
      <div
        className={cn(
          "absolute z-30 mt-1 w-60 max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-line bg-surface shadow-[0_8px_24px_rgba(75,56,45,0.12)]",
          align === "end" ? "right-0" : "left-0",
        )}
        onClick={(event) => {
          // Menü öğesine tıklanınca paneli kapat (form alanlarına tıklamada açık kalsın).
          if ((event.target as HTMLElement).closest("[data-menu-item]")) ref.current?.removeAttribute("open");
        }}
      >
        {children}
      </div>
    </details>
  );
}

function MenuItems({ items }: { items: { label: string; onSelect: () => void }[] }) {
  return (
    <div className="py-1">
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          data-menu-item
          onClick={item.onSelect}
          className="block w-full px-3 py-2 text-left text-xs text-ink hover:bg-subtle"
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

function ColorChoices({ value, onChange }: { value: string; onChange: (color: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {swatches.map((swatch) => (
        <button
          key={swatch}
          type="button"
          aria-label={`Renk ${swatch}`}
          aria-pressed={value.toUpperCase() === swatch}
          onClick={() => onChange(swatch)}
          className={cn("size-6 rounded-full border", value.toUpperCase() === swatch ? "border-ink" : "border-line")}
          style={{ background: swatch }}
        />
      ))}
      <input
        type="color"
        value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : "#4B382D"}
        onChange={(event) => onChange(event.target.value.toUpperCase())}
        aria-label="Özel renk"
        className="size-6 cursor-pointer rounded border border-line bg-transparent p-0"
      />
    </div>
  );
}

export function DesignEditor({ slides, index, format, onSlides, onIndex, onFormat, onCredit }: DesignEditorProps) {
  const [selectedId, setSelectedId] = useState<string | null>("baslik");
  const [message, setMessage] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [stockTarget, setStockTarget] = useState<"replace" | "add" | null>(null);
  const [poolTarget, setPoolTarget] = useState<"replace" | "add" | "background" | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const replaceRef = useRef(false);
  const templateRaw = useSyncExternalStore(
    subscribeTemplates,
    () => templateSnapshot,
    () => "[]",
  );
  const savedTemplates = useMemo(() => parseTemplates(templateRaw), [templateRaw]);

  // Görsel paneli açılınca ekranın altında kalmasın.
  useEffect(() => {
    if (stockTarget || poolTarget) pickerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [stockTarget, poolTarget]);

  const currentIndex = Math.min(index, slides.length - 1);
  const slide = slides[currentIndex];
  if (!slide) return null;
  const selected = slide.elements.find((item) => item.id === selectedId) ?? null;

  function commit(nextSlides: SlideDesign[], nextIndex = currentIndex) {
    onSlides(nextSlides);
    onIndex(nextIndex);
  }

  function updateSlide(patch: Partial<SlideDesign> | ((item: SlideDesign) => SlideDesign)) {
    commit(
      slides.map((item, position) => {
        if (position !== currentIndex) return item;
        const next = typeof patch === "function" ? patch(item) : { ...item, ...patch };
        return describeSlide(next);
      }),
    );
  }

  function patchElement(id: string, patch: Partial<DesignElement>) {
    updateSlide((item) => ({
      ...item,
      elements: item.elements.map((element) => (element.id === id ? { ...element, ...patch } : element)),
    }));
  }

  function addElement(element: DesignElement) {
    if (slide.elements.length >= 12) {
      setMessage("Bir slaytta en fazla 12 öğe olabilir.");
      return;
    }
    setMessage(null);
    updateSlide((item) => ({ ...item, elements: [...item.elements, element] }));
    setSelectedId(element.id);
  }

  async function addImageFile(file: File | undefined) {
    if (!file) return;
    try {
      const src = await readDesignImage(file);
      setMessage(null);
      if (replaceRef.current && selected?.kind === "image") {
        const previous = selected.credit;
        patchElement(selected.id, { src, scale: 1, credit: "" });
        if (previous) onCredit?.("", previous);
      } else {
        addElement(createImageElement(src));
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Fotoğraf eklenemedi.");
    } finally {
      replaceRef.current = false;
    }
  }

  function addStockImage(src: string, credit: string) {
    let previous = "";
    if (stockTarget === "replace" && selected?.kind === "image") {
      previous = selected.credit;
      patchElement(selected.id, {
        src,
        scale: 1,
        focusX: 50,
        focusY: 50,
        credit,
      });
      setMessage(null);
    } else {
      addElement(createImageElement(src, credit));
    }
    setStockTarget(null);
    if (credit || previous) onCredit?.(credit, previous);
    if (credit) {
      setMessage("Görsel eklendi. Lisans gereği atıf açıklama metninin sonuna eklendi; silme.");
    }
  }

  function addPoolImage(src: string) {
    const target = poolTarget;
    setPoolTarget(null);
    setMessage(null);
    if (target === "replace" && selected?.kind === "image") {
      const previous = selected.credit;
      patchElement(selected.id, {
        src,
        scale: 1,
        focusX: 50,
        focusY: 50,
        credit: "",
      });
      if (previous) onCredit?.("", previous);
      return;
    }
    if (slide.elements.length >= 12) {
      setMessage("Bir slaytta en fazla 12 öğe olabilir.");
      return;
    }
    const element = createImageElement(src);
    if (target === "background") {
      updateSlide((item) =>
        asBackground(
          {
            ...item,
            elements: [...item.elements, { ...element, fit: "contain" }],
          },
          element.id,
        ),
      );
      setSelectedId(element.id);
      setMessage("Görsel yarı saydam arka plan yapıldı. Saydamlığı sağdaki ayardan değiştirebilirsin.");
      return;
    }
    addElement(element);
  }

  function makeBackground(id: string) {
    updateSlide((item) => asBackground(item, id));
    setMessage("Görsel tüm slayta yayıldı ve en arkaya alındı.");
  }

  function openPicker(kind: "pool" | "stock", target: "replace" | "add" | "background") {
    setMessage(null);
    if (kind === "pool") {
      setStockTarget(null);
      setPoolTarget(target);
    } else {
      setPoolTarget(null);
      setStockTarget(target === "background" ? "add" : target);
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files[0];
    if (file) void addImageFile(file);
  }

  function applyTemplate(template: TemplateId) {
    const imageElement = slide.elements.find((item) => item.kind === "image" && item.src);
    const image = imageElement?.src ?? "";
    const heading = slide.elements.find((item) => item.role === "baslik")?.text || "Başlık buraya";
    const detail = slide.elements.find((item) => item.role === "aciklama")?.text || "";
    updateSlide(createSlide(template, slide.size, heading, detail, image, imageElement?.credit ?? ""));
    setSelectedId(template === "fotograf" ? "foto" : "baslik");
  }

  function saveTemplate() {
    const name = templateName.trim().slice(0, 40) || "Şablonum";
    let stripped = false;
    const elements = slide.elements.map((element) => {
      if (element.kind === "image" && element.src.length > 180_000) {
        stripped = true;
        return { ...element, src: "" };
      }
      return { ...element };
    });
    const next: SavedTemplate = {
      id: crypto.randomUUID(),
      name,
      slide: describeSlide({
        size: slide.size,
        background: slide.background,
        elements,
      }),
    };
    const all = [next, ...savedTemplates].slice(0, 8);
    try {
      publishTemplates(JSON.stringify(all));
      setTemplateName("");
      setMessage(
        stripped
          ? "Şablon kaydedildi. Fotoğraf çok büyük olduğu için şablona alınmadı."
          : "Şablon kaydedildi. Bu tarayıcıda yeniden kullanabilirsin.",
      );
    } catch {
      setMessage("Şablon kaydedilemedi. Tarayıcı deposu dolu.");
    }
  }

  function removeTemplate(id: string) {
    try {
      publishTemplates(JSON.stringify(savedTemplates.filter((item) => item.id !== id)));
    } catch {
      setMessage("Şablon silinemedi.");
    }
  }

  function applyStored(template: SavedTemplate) {
    updateSlide(describeSlide({ ...template.slide, size: slide.size }));
    setSelectedId(template.slide.elements.find((element) => element.kind === "image")?.id ?? "baslik");
  }

  function setSize(size: CanvasSizeId) {
    commit(slides.map((item) => describeSlide({ ...item, size })));
  }

  async function exportPng() {
    setExporting(true);
    setMessage(null);
    try {
      await downloadSlide(slide, `rota-slayt-${currentIndex + 1}.png`);
    } catch {
      setMessage("Slayt indirilemedi. Tekrar dene.");
    } finally {
      setExporting(false);
    }
  }

  const isBackground = (element: DesignElement) =>
    element.kind === "image" && element.x === 0 && element.y === 0 && element.w === 100 && element.h === 100;

  const imageSources = (target: "replace" | "add") => [
    {
      label: "Bilgisayardan yükle",
      onSelect: () => {
        replaceRef.current = target === "replace";
        fileRef.current?.click();
      },
    },
    { label: "Kulüp görselleri", onSelect: () => openPicker("pool", target) },
    { label: "Stok görsel (Openverse)", onSelect: () => openPicker("stock", target) },
  ];

  return (
    <div className="space-y-4">
      {/* Araç çubuğu: gönderi türü, boyut, şablon */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-background p-2">
        <div
          role="radiogroup"
          aria-label="Gönderi türü"
          className="inline-flex rounded-lg border border-line bg-surface p-0.5"
        >
          {(["tekli", "carousel"] as const).map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={format === option}
              onClick={() => onFormat(option)}
              className={cn(
                "h-7 rounded-md px-3 text-xs font-medium",
                format === option ? "bg-accent text-white" : "text-ink hover:bg-subtle",
              )}
            >
              {option === "tekli" ? "Tekli" : "Carousel"}
            </button>
          ))}
        </div>

        <select
          aria-label="Slayt boyutu"
          value={slide.size}
          onChange={(event) => setSize(event.target.value as CanvasSizeId)}
          className={compactSelectStyles}
        >
          {(Object.keys(canvasSizes) as CanvasSizeId[]).map((size) => (
            <option key={size} value={size}>
              {`${canvasSizes[size].label} · ${canvasSizes[size].detail}`}
            </option>
          ))}
        </select>

        <select
          aria-label="Şablon uygula"
          value=""
          onChange={(event) => {
            const value = event.target.value;
            const stored = savedTemplates.find((item) => item.id === value);
            if (stored) applyStored(stored);
            else if (designTemplates.some((item) => item.id === value)) applyTemplate(value as TemplateId);
          }}
          className={compactSelectStyles}
        >
          <option value="">Şablon uygula…</option>
          <optgroup label="Hazır şablonlar">
            {designTemplates.map((template) => (
              <option key={template.id} value={template.id}>
                {template.label}
              </option>
            ))}
          </optgroup>
          {savedTemplates.length > 0 && (
            <optgroup label="Kaydettiklerim">
              {savedTemplates.map((template) => (
                <option key={template.id} value={template.id}>
                  {template.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>

        <Popover label="Şablonlarım">
          <div className="space-y-2 p-3">
            <p className="text-xs text-muted">
              Bu slaytı şablon olarak kaydet. Şablonlar yalnızca bu tarayıcıda durur.
            </p>
            <div className="flex gap-2">
              <input
                value={templateName}
                onChange={(event) => setTemplateName(event.target.value)}
                placeholder="Şablon adı"
                aria-label="Şablon adı"
                maxLength={40}
                className={cn(inputStyles, "h-8 text-xs")}
              />
              <button type="button" onClick={saveTemplate} className={buttonStyles({ size: "sm" })}>
                Kaydet
              </button>
            </div>
            {savedTemplates.length > 0 && (
              <ul className="divide-y divide-line border-t border-line pt-1">
                {savedTemplates.map((template) => (
                  <li key={template.id} className="flex items-center justify-between gap-2 py-1.5 text-xs text-ink">
                    <span className="truncate">{template.name}</span>
                    <button
                      type="button"
                      onClick={() => removeTemplate(template.id)}
                      className="shrink-0 text-muted hover:text-[#a2452f]"
                    >
                      Sil
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Popover>
      </div>

      {format === "carousel" && (
        <div className="flex flex-wrap items-center gap-2">
          {slides.map((item, position) => (
            <Pill
              key={`${item.title}-${position}`}
              active={position === currentIndex}
              onClick={() => {
                onIndex(position);
                setSelectedId("baslik");
              }}
            >
              {`Slayt ${position + 1}`}
            </Pill>
          ))}
          <button
            type="button"
            onClick={() => {
              if (slides.length >= 10) return;
              commit([...slides, createSlide("sade", slide.size, "Yeni slayt", "")], slides.length);
              setSelectedId("baslik");
            }}
            disabled={slides.length >= 10}
            className={buttonStyles({ variant: "ghost", size: "sm" })}
          >
            + Slayt
          </button>
          {slides.length > 2 && (
            <button
              type="button"
              onClick={() => {
                const next = slides.filter((_, position) => position !== currentIndex);
                commit(next, Math.max(0, currentIndex - 1));
                setSelectedId("baslik");
              }}
              className={buttonStyles({ variant: "ghost", size: "sm" })}
            >
              Bu slaytı sil
            </button>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_250px] lg:items-start">
        <div onDragOver={(event) => event.preventDefault()} onDrop={onDrop}>
          <DesignStage
            slide={slide}
            interactive
            selectedId={selectedId}
            onSelect={setSelectedId}
            onChangeElement={(id, patch) => patchElement(id, patch)}
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted">Öğeyi sürükleyerek taşı, köşesinden boyutlandır.</p>
            <button
              type="button"
              onClick={() => void exportPng()}
              disabled={exporting}
              className={buttonStyles({ variant: "ghost", size: "sm" })}
            >
              <Icon name="upload" className="size-3.5 rotate-180" />
              {exporting ? "Hazırlanıyor…" : "PNG indir"}
            </button>
          </div>
        </div>

        <div className="space-y-4 rounded-lg border border-line bg-background p-3">
          <div className="flex flex-wrap gap-2">
            <Popover label="Yazı ekle">
              <MenuItems
                items={textRoles.map((role) => ({
                  label: textRoleLabels[role],
                  onSelect: () => addElement(createTextElement(role as TextRole)),
                }))}
              />
            </Popover>
            <Popover label="Görsel ekle" align="end">
              <MenuItems
                items={[
                  ...imageSources("add"),
                  { label: "Yarı saydam arka plan (kulüp görseli)", onSelect: () => openPicker("pool", "background") },
                ]}
              />
            </Popover>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-ink">Arka plan rengi</p>
            <ColorChoices value={slide.background} onChange={(background) => updateSlide({ background })} />
          </div>

          <div>
            <p className="mb-1.5 text-xs font-medium text-ink">Öğeler</p>
            <div className="flex flex-col gap-0.5">
              {slide.elements.map((element) => {
                const active = element.id === selected?.id;
                return (
                  <button
                    key={element.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedId(element.id)}
                    className={cn(
                      "truncate rounded-md px-2 py-1.5 text-left text-xs font-medium",
                      active ? "bg-accent text-white" : "text-ink hover:bg-subtle",
                    )}
                  >
                    {isBackground(element) && !namedElements[element.id] ? "Arka plan görseli" : elementLabel(element)}
                  </button>
                );
              })}
            </div>
          </div>

          {selected && (
            <div className="space-y-3 border-t border-line pt-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-ink">
                  {isBackground(selected) && !namedElements[selected.id] ? "Arka plan görseli" : elementLabel(selected)}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    updateSlide((item) => ({
                      ...item,
                      elements: item.elements.filter((element) => element.id !== selected.id),
                    }));
                    setSelectedId(null);
                  }}
                  className="text-xs text-muted hover:text-[#a2452f]"
                >
                  Sil
                </button>
              </div>

              {selected.kind === "text" && (
                <>
                  <textarea
                    value={selected.text}
                    aria-label={`${textRoleLabels[selected.role]} metni`}
                    onChange={(event) => patchElement(selected.id, { text: event.target.value.slice(0, 400) })}
                    rows={3}
                    className={cn(inputStyles, "resize-y leading-relaxed")}
                  />
                  <ColorChoices value={selected.color} onChange={(color) => patchElement(selected.id, { color })} />
                  <Slider
                    label="Yazı boyutu"
                    min={16}
                    max={120}
                    step={1}
                    value={selected.fontSize}
                    suffix={`${selected.fontSize} px`}
                    onChange={(fontSize) => patchElement(selected.id, { fontSize })}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <Pill
                      active={selected.font === "display"}
                      onClick={() => patchElement(selected.id, { font: "display" })}
                    >
                      Serif
                    </Pill>
                    <Pill active={selected.font === "sans"} onClick={() => patchElement(selected.id, { font: "sans" })}>
                      Düz
                    </Pill>
                    <Pill active={selected.font === "mono"} onClick={() => patchElement(selected.id, { font: "mono" })}>
                      Kod
                    </Pill>
                    <Pill
                      active={selected.align === "left"}
                      onClick={() => patchElement(selected.id, { align: "left" })}
                    >
                      Sola
                    </Pill>
                    <Pill
                      active={selected.align === "center"}
                      onClick={() => patchElement(selected.id, { align: "center" })}
                    >
                      Ortaya
                    </Pill>
                  </div>
                </>
              )}

              {selected.kind === "image" && (
                <>
                  <Popover label={selected.src ? "Görseli değiştir" : "Görsel seç"}>
                    <MenuItems items={imageSources("replace")} />
                  </Popover>
                  <Slider
                    label="Görünürlük"
                    min={5}
                    max={100}
                    step={1}
                    value={Math.round(selected.opacity * 100)}
                    suffix={`%${Math.round(selected.opacity * 100)}`}
                    onChange={(value) => patchElement(selected.id, { opacity: value / 100 })}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <Pill active={selected.fit === "cover"} onClick={() => patchElement(selected.id, { fit: "cover" })}>
                      Doldur
                    </Pill>
                    <Pill
                      active={selected.fit === "contain"}
                      onClick={() => patchElement(selected.id, { fit: "contain" })}
                    >
                      Sığdır
                    </Pill>
                    {!isBackground(selected) && <Pill onClick={() => makeBackground(selected.id)}>Arka plan yap</Pill>}
                  </div>
                  <details className="group">
                    <summary className="cursor-pointer select-none text-xs font-medium text-muted hover:text-ink">
                      Ölçek ve kırpma
                    </summary>
                    <div className="mt-2 space-y-3">
                      <Slider
                        label="Ölçek"
                        min={1}
                        max={2.5}
                        step={0.05}
                        value={selected.scale}
                        suffix={`%${Math.round(selected.scale * 100)}`}
                        onChange={(scale) => patchElement(selected.id, { scale })}
                      />
                      <Slider
                        label="Yatay konum"
                        min={0}
                        max={100}
                        step={1}
                        value={selected.focusX}
                        suffix={`${Math.round(selected.focusX)}`}
                        onChange={(focusX) => patchElement(selected.id, { focusX })}
                      />
                      <Slider
                        label="Dikey konum"
                        min={0}
                        max={100}
                        step={1}
                        value={selected.focusY}
                        suffix={`${Math.round(selected.focusY)}`}
                        onChange={(focusY) => patchElement(selected.id, { focusY })}
                      />
                    </div>
                  </details>
                  {selected.credit && <p className="text-[11px] leading-relaxed text-muted">{selected.credit}</p>}
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {message && (
        <p role="status" className="rounded-lg border border-line bg-subtle px-3 py-2 text-sm text-ink">
          {message}
        </p>
      )}

      <div ref={pickerRef} className="scroll-mt-24">
        {stockTarget && <StockImagePicker onPick={addStockImage} onClose={() => setStockTarget(null)} />}
        {poolTarget && <PoolImagePicker onPick={addPoolImage} onClose={() => setPoolTarget(null)} />}
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          void addImageFile(event.target.files?.[0]);
          event.target.value = "";
        }}
        className="sr-only"
        tabIndex={-1}
      />
    </div>
  );
}
