"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { INSTAGRAM_HANDLE } from "@/lib/mock/user";
import { canvasSizes, type SlideDesign } from "@/lib/posts/design";
import type { PostFormat } from "@/lib/posts/types";
import { Icon } from "@/components/ui/icon";
import { DesignStage } from "@/components/studio/design-stage";

type InstagramPreviewProps = {
  title: string;
  caption: string;
  hashtags: string[];
  format: PostFormat;
  images?: string[];
  design?: SlideDesign[];
  /** Görsel yüklenmemiş gönderilerde gösterilecek slayt sayısı */
  slideCount?: number;
  className?: string;
};

export function InstagramPreview({
  title,
  caption,
  hashtags,
  format,
  images = [],
  design = [],
  slideCount = 1,
  className,
}: InstagramPreviewProps) {
  const [index, setIndex] = useState(0);
  const designed = design.filter((slide) => slide.elements.length > 0);
  const useDesign = designed.length > 0;
  const total = useDesign ? (format === "carousel" ? designed.length : 1) : format === "carousel" ? Math.max(images.length, slideCount, 1) : 1;
  const current = Math.min(index, total - 1);
  const image = images[current];
  const designSlide = useDesign ? designed[current] : undefined;
  const frame = designSlide ? canvasSizes[designSlide.size] : null;

  return (
    <div
      className={cn(
        "mx-auto w-full max-w-sm overflow-hidden rounded-xl border border-line bg-white text-[13px] text-[#262626]",
        className,
      )}
    >
      <div className="flex items-center gap-2.5 px-3 py-2.5">
        <span className="grid size-8 place-items-center rounded-full bg-accent font-display text-sm text-white">
          R
        </span>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="text-[13px] font-semibold">{INSTAGRAM_HANDLE}</p>
          <p className="text-[11px] text-[#737373]">Bartın Üniversitesi</p>
        </div>
        <Icon name="more" className="size-5" />
      </div>

      <div className="relative bg-subtle" style={frame ? { aspectRatio: `${frame.width} / ${frame.height}` } : { aspectRatio: "1" }}>
        {designSlide ? (
          <div className="absolute inset-0">
            <DesignStage slide={designSlide} fill />
          </div>
        ) : image ? (
          <Image src={image} alt="Gönderi görseli" fill unoptimized className="object-cover" />
        ) : (
          <div className="flex size-full flex-col justify-between bg-[#efe6db] p-6">
            <span className="text-[10px] font-medium uppercase tracking-[0.2em] text-accent">
              Rota Meta Kariyer
            </span>
            <p className="line-clamp-5 font-display text-2xl leading-tight text-ink">
              {title || "Gönderi başlığı burada görünecek"}
            </p>
            <span className="flex items-center gap-1.5 text-[11px] text-muted">
              <Icon name="image" className="size-3.5" />
              Görsel eklenmedi
            </span>
          </div>
        )}

        {total > 1 && (
          <>
            <span className="absolute right-3 top-3 rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white">
              {current + 1}/{total}
            </span>
            {current > 0 && (
              <button
                type="button"
                onClick={() => setIndex(current - 1)}
                aria-label="Önceki görsel"
                className="absolute left-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#262626]"
              >
                <Icon name="chevron-left" className="size-4" />
              </button>
            )}
            {current < total - 1 && (
              <button
                type="button"
                onClick={() => setIndex(current + 1)}
                aria-label="Sonraki görsel"
                className="absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[#262626]"
              >
                <Icon name="chevron-right" className="size-4" />
              </button>
            )}
          </>
        )}
      </div>

      <div className="px-3 pb-3 pt-2.5">
        <div className="relative flex items-center gap-4">
          <Icon name="heart" className="size-6" />
          <Icon name="message" className="size-6" />
          <Icon name="send" className="size-6" />
          {total > 1 && (
            <div className="absolute left-1/2 flex -translate-x-1/2 gap-1">
              {Array.from({ length: total }, (_, dot) => (
                <span
                  key={dot}
                  className={cn("size-1.5 rounded-full", dot === current ? "bg-[#0095f6]" : "bg-[#dbdbdb]")}
                />
              ))}
            </div>
          )}
          <Icon name="bookmark" className="ml-auto size-6" />
        </div>

        <p className="mt-2.5 whitespace-pre-line break-words leading-snug">
          <span className="font-semibold">{INSTAGRAM_HANDLE}</span>{" "}
          {caption || <span className="text-[#737373]">Açıklama metni burada görünecek.</span>}
          {hashtags.length > 0 && (
            <>
              {"\n"}
              <span className="text-[#00376b]">{hashtags.join(" ")}</span>
            </>
          )}
        </p>
        <p className="mt-2 text-[10px] uppercase tracking-wide text-[#737373]">Önizleme</p>
      </div>
    </div>
  );
}
