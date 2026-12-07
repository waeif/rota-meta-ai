"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { generateCarouselPlan } from "@/lib/ai/actions";
import { carouselTopicLabels, type CarouselPlan } from "@/lib/ai/carousel";
import { cn } from "@/lib/cn";
import {
  buildPlannedSlides,
  HEADER_LOGO_PATH,
  headerLogoColor,
  type ClubLogoOption,
} from "@/lib/posts/carousel-layout";
import { canvasSizes, type CanvasSizeId, type SlideDesign } from "@/lib/posts/design";
import { buttonStyles } from "@/components/ui/button";
import { compactSelectStyles } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { readLogoImage, tintLogo } from "./download-slide";
import { PoolImagePicker } from "./pool-image-picker";

export type GeneratedCarousel = {
  plan: CarouselPlan;
  slides: SlideDesign[];
  warnings: string[];
};

type CarouselGeneratorProps = {
  newsId: string;
  sourceName: string;
  /** Kaynak tam metin vermiyorsa yapay zekâ yalnızca kısa özetle çalışır; kullanıcı uyarılır. */
  fullText: boolean;
  defaultSize: CanvasSizeId;
  /** Üretim bittiğinde editöre aktarılır; kaydetme kararı kullanıcıda kalır. */
  onGenerated: (result: GeneratedCarousel) => void;
};

type Stage = "idle" | "plan" | "build";

const stageText: Record<Exclude<Stage, "idle">, string> = {
  plan: "Haber analiz ediliyor, slayt akışı ve tasarım belirleniyor…",
  build: "Slaytlar hazırlanıyor…",
};

/**
 * Haberden yapay zekâ ile carousel üretir. Plan sunucuda doğrulanır, slaytlar tarayıcıda
 * mevcut tasarım öğelerine çevrilir; sonuç editörde tamamen düzenlenebilir.
 */
export function CarouselGenerator({ newsId, sourceName, fullText, defaultSize, onGenerated }: CarouselGeneratorProps) {
  const [pending, startTransition] = useTransition();
  const [stage, setStage] = useState<Stage>("idle");
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<{ text: string; warnings: string[] } | null>(null);
  const [size, setSize] = useState<CanvasSizeId>(defaultSize);
  const [logo, setLogo] = useState<ClubLogoOption | null>(null);
  const [picking, setPicking] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);

  async function chooseLogo(src: string) {
    setPicking(false);
    setLogoBusy(true);
    setError(null);
    try {
      const small = await readLogoImage(src);
      setLogo((current) => ({ src: small, position: current?.position ?? "kose", opacity: current?.opacity ?? 0.9 }));
    } catch (logoError) {
      setError(logoError instanceof Error ? logoError.message : "Logo hazırlanamadı.");
    } finally {
      setLogoBusy(false);
    }
  }

  function generate() {
    setError(null);
    setSummary(null);
    // Geçişin (transition) dışında ayarlanır; içeride ayarlansa istek bitene kadar ekrana yansımaz.
    setStage("plan");
    startTransition(async () => {
      const result = await generateCarouselPlan({ newsId });
      if (result.error || !result.plan) {
        setStage("idle");
        setError(result.error ?? "Yapay zekâ carousel hazırlayamadı.");
        return;
      }
      setStage("build");
      const headerLogo = await tintLogo(HEADER_LOGO_PATH, headerLogoColor(result.plan));
      const slides = buildPlannedSlides(result.plan, {
        size,
        sourceName,
        clubLogo: logo,
        headerLogo,
      });
      const warnings = [
        ...(result.warnings ?? []),
        ...(headerLogo ? [] : ["Üniversite logosu bulunamadı (public/bartin-universitesi-logo.png)."]),
      ];
      onGenerated({ plan: result.plan, slides, warnings });
      setSummary({
        text: `${slides.length} slayt hazırlandı · ${carouselTopicLabels[result.plan.topic]}${
          result.plan.concept ? ` · ${result.plan.concept}` : ""
        }`,
        warnings,
      });
      setStage("idle");
    });
  }

  const busy = pending || stage !== "idle";

  return (
    <div className="space-y-3 rounded-lg border border-accent/25 bg-accent/5 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={generate} disabled={busy || logoBusy} className={buttonStyles({ size: "sm" })}>
          <Icon name="sparkles" className="size-4" />
          {busy ? "Hazırlanıyor…" : "AI ile carousel oluştur"}
        </button>
        <label className="sr-only" htmlFor="carousel-size">
          Carousel boyutu
        </label>
        <select
          id="carousel-size"
          value={size}
          disabled={busy}
          onChange={(event) => setSize(event.target.value as CanvasSizeId)}
          className={compactSelectStyles}
        >
          {(Object.keys(canvasSizes) as CanvasSizeId[]).map((option) => (
            <option key={option} value={option}>
              {`${canvasSizes[option].label} · ${canvasSizes[option].detail}`}
            </option>
          ))}
        </select>
        {!logo && (
          <button
            type="button"
            onClick={() => setPicking((value) => !value)}
            disabled={busy || logoBusy}
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            {logoBusy ? "Logo hazırlanıyor…" : "Kulüp logosu ekle"}
          </button>
        )}
      </div>

      {logo && (
        <div className="flex flex-wrap items-center gap-3 rounded-md border border-line bg-surface p-2">
          <span
            className="relative size-10 shrink-0 overflow-hidden rounded border border-line"
            style={{ backgroundColor: "#4B382D" }}
          >
            <Image src={logo.src} alt="Seçilen kulüp logosu" fill unoptimized className="object-contain p-0.5" />
          </span>
          <div role="radiogroup" aria-label="Logo konumu" className="inline-flex rounded-md border border-line p-0.5">
            {(["kose", "orta"] as const).map((position) => (
              <button
                key={position}
                type="button"
                role="radio"
                aria-checked={logo.position === position}
                onClick={() => setLogo({ ...logo, position, opacity: position === "orta" ? 0.08 : 0.9 })}
                className={cn(
                  "h-7 rounded px-2.5 text-xs",
                  logo.position === position ? "bg-accent text-white" : "text-ink hover:bg-subtle",
                )}
              >
                {position === "kose" ? "Köşede" : "Ortada, soluk"}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-xs text-muted">
            Görünürlük
            <input
              type="range"
              min={5}
              max={100}
              value={Math.round(logo.opacity * 100)}
              onChange={(event) => setLogo({ ...logo, opacity: Number(event.target.value) / 100 })}
              className="w-24 accent-[#8B654A]"
            />
            <span className="w-9 tabular-nums text-ink">%{Math.round(logo.opacity * 100)}</span>
          </label>
          <button type="button" onClick={() => setLogo(null)} className="text-xs text-muted hover:text-[#a2452f]">
            Kaldır
          </button>
        </div>
      )}

      {picking && <PoolImagePicker onPick={(src) => void chooseLogo(src)} onClose={() => setPicking(false)} />}

      {busy && stage !== "idle" && (
        <p role="status" className="flex items-center gap-2 text-xs text-ink">
          <span className="size-2 animate-pulse rounded-full bg-accent" aria-hidden="true" />
          {stageText[stage]}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-[#a2452f]">
          {error}
        </p>
      )}
      {summary && !busy && (
        <div role="status" className="space-y-1 text-xs text-ink">
          <p>{summary.text}</p>
          {summary.warnings.length > 0 && (
            <ul className="list-inside list-disc text-muted">
              {summary.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {!fullText && !busy && (
        <p className="text-xs text-[#94651d]">
          {sourceName} beslemesinde yalnızca kısa özet var; yapay zekâ özetin dışına çıkmayacağı için carousel 2–3 slayt
          olur. Daha ayrıntılı içerik için tam metin veren kaynakları tercih et.
        </p>
      )}
      {!summary && !busy && !error && (
        <p className="text-xs text-muted">
          Yapay zekâ haberi konusuna göre tasarlanmış slaytlara böler. Sonuç editörde tamamen düzenlenebilir; hiçbir şey
          kendiliğinden kaydedilmez veya paylaşılmaz.
        </p>
      )}
    </div>
  );
}
