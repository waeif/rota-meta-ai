"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { generateCarouselPlan, generateLearningPlan } from "@/lib/ai/actions";
import {
  carouselTopicLabels,
  learningLevelLabels,
  learningLevels,
  learningSuggestions,
  type CarouselPlan,
  type LearningLevel,
} from "@/lib/ai/carousel";
import { cn } from "@/lib/cn";
import {
  buildPlannedSlides,
  HEADER_LOGO_PATH,
  headerLogoColor,
  type ClubLogoOption,
} from "@/lib/posts/carousel-layout";
import { canvasSizes, type CanvasSizeId, type SlideDesign } from "@/lib/posts/design";
import { buttonStyles } from "@/components/ui/button";
import { compactSelectStyles, inputStyles } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { readLogoImage, tintLogo } from "./download-slide";
import { PoolImagePicker } from "./pool-image-picker";

export type GeneratedCarousel = {
  plan: CarouselPlan;
  slides: SlideDesign[];
  warnings: string[];
  /** Bilgi içeriğinde tekli gönderi seçildiyse true. */
  single: boolean;
};

/** Haberden carousel ya da konudan öğretici (bilgi) içerik. */
export type GeneratorSource =
  | {
      kind: "haber";
      newsId: string;
      sourceName: string;
      /** Kaynak tam metin vermiyorsa yapay zekâ yalnızca kısa özetle çalışır; kullanıcı uyarılır. */
      fullText: boolean;
    }
  | { kind: "bilgi" };

type CarouselGeneratorProps = {
  source: GeneratorSource;
  defaultSize: CanvasSizeId;
  /** Üretim bittiğinde editöre aktarılır; kaydetme kararı kullanıcıda kalır. */
  onGenerated: (result: GeneratedCarousel) => void;
};

type Stage = "idle" | "plan" | "build";

const stageText: Record<GeneratorSource["kind"], Record<Exclude<Stage, "idle">, string>> = {
  haber: {
    plan: "Haber analiz ediliyor, slayt akışı ve tasarım belirleniyor…",
    build: "Slaytlar hazırlanıyor…",
  },
  bilgi: {
    plan: "Konu planlanıyor, anlatım ve örnekler hazırlanıyor…",
    build: "Slaytlar hazırlanıyor…",
  },
};

/**
 * Haberden yapay zekâ ile carousel üretir. Plan sunucuda doğrulanır, slaytlar tarayıcıda
 * mevcut tasarım öğelerine çevrilir; sonuç editörde tamamen düzenlenebilir.
 */
export function CarouselGenerator({ source, defaultSize, onGenerated }: CarouselGeneratorProps) {
  const learning = source.kind === "bilgi";
  const [topic, setTopic] = useState("");
  const [level, setLevel] = useState<LearningLevel>("baslangic");
  const [single, setSingle] = useState(false);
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
      const result =
        source.kind === "haber"
          ? await generateCarouselPlan({ newsId: source.newsId })
          : await generateLearningPlan({ topic, level, single });
      if (result.error || !result.plan) {
        setStage("idle");
        setError(result.error ?? "Yapay zekâ carousel hazırlayamadı.");
        return;
      }
      setStage("build");
      const headerLogo = await tintLogo(HEADER_LOGO_PATH, headerLogoColor(result.plan));
      const slides = buildPlannedSlides(result.plan, {
        size,
        sourceName: source.kind === "haber" ? source.sourceName : "",
        clubLogo: logo,
        headerLogo,
      });
      const warnings = [
        ...(result.warnings ?? []),
        ...(headerLogo ? [] : ["Üniversite logosu bulunamadı (public/bartin-universitesi-logo.png)."]),
      ];
      onGenerated({ plan: result.plan, slides, warnings, single: learning && single });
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
      {learning && (
        <div className="space-y-2">
          <label htmlFor="learning-topic" className="block text-xs font-medium text-ink">
            Öğretici içerik konusu
          </label>
          <input
            id="learning-topic"
            value={topic}
            maxLength={120}
            disabled={busy}
            onChange={(event) => setTopic(event.target.value)}
            placeholder="Ör. Python'da listeler"
            className={inputStyles}
          />
          <div className="flex flex-wrap gap-1.5" aria-label="Hazır konu önerileri">
            {learningSuggestions.map((suggestion) => (
              <button
                key={suggestion}
                type="button"
                disabled={busy}
                onClick={() => setTopic(suggestion)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px]",
                  topic === suggestion
                    ? "border-accent bg-accent text-white"
                    : "border-line bg-surface text-ink hover:border-accent/50",
                )}
              >
                {suggestion}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="learning-level">
              Seviye
            </label>
            <select
              id="learning-level"
              value={level}
              disabled={busy}
              onChange={(event) => setLevel(event.target.value as LearningLevel)}
              className={compactSelectStyles}
            >
              {learningLevels.map((option) => (
                <option key={option} value={option}>
                  {`Seviye: ${learningLevelLabels[option]}`}
                </option>
              ))}
            </select>
            <div role="radiogroup" aria-label="Biçim" className="inline-flex rounded-md border border-line p-0.5">
              {([false, true] as const).map((option) => (
                <button
                  key={String(option)}
                  type="button"
                  role="radio"
                  aria-checked={single === option}
                  disabled={busy}
                  onClick={() => setSingle(option)}
                  className={cn(
                    "h-7 rounded px-2.5 text-xs",
                    single === option ? "bg-accent text-white" : "text-ink hover:bg-subtle",
                  )}
                >
                  {option ? "Tekli" : "Carousel"}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={generate}
          disabled={busy || logoBusy || (learning && topic.trim().length < 3)}
          className={buttonStyles({ size: "sm" })}
        >
          <Icon name="sparkles" className="size-4" />
          {busy ? "Hazırlanıyor…" : learning ? "AI ile bilgi oluştur" : "AI ile carousel oluştur"}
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
          {stageText[source.kind][stage]}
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
      {source.kind === "haber" && !source.fullText && !busy && (
        <p className="text-xs text-[#94651d]">
          {source.sourceName} beslemesinde yalnızca kısa özet var; yapay zekâ özetin dışına çıkmayacağı için carousel
          2–3 slayt olur. Daha ayrıntılı içerik için tam metin veren kaynakları tercih et.
        </p>
      )}
      {!summary && !busy && !error && (
        <p className="text-xs text-muted">
          {learning
            ? "Yapay zekâ konuyu adım adım anlatan, gerektiğinde kod örnekli slaytlar hazırlar. Güncel istatistik veya tarih yazmaz."
            : "Yapay zekâ haberi konusuna göre tasarlanmış slaytlara böler."}{" "}
          Sonuç editörde tamamen düzenlenebilir; hiçbir şey kendiliğinden kaydedilmez veya paylaşılmaz.
        </p>
      )}
    </div>
  );
}
