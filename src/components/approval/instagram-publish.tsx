"use client";

import { useState } from "react";
import {
  getInstagramStatus,
  publishPostToInstagram,
  uploadPublishImage,
  type InstagramStatus,
} from "@/lib/instagram/actions";
import { canvasSizes } from "@/lib/posts/design";
import { CAPTION_LIMIT, type Post } from "@/lib/posts/types";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { DesignStage } from "@/components/studio/design-stage";
import { slideToJpeg } from "@/components/studio/download-slide";

type Phase =
  | { kind: "closed" }
  | { kind: "review"; status: InstagramStatus | null }
  | { kind: "working"; text: string }
  | { kind: "done"; permalink: string; captionOk?: boolean; warning?: string }
  | { kind: "error"; text: string; status: InstagramStatus | null };

function captionOf(post: Post) {
  return [post.caption.trim(), post.hashtags.join(" ").trim()].filter(Boolean).join("\n\n");
}

/**
 * Onaylanmış içeriği Instagram'da paylaşma penceresi. Önce önizleme ve hesap gösterilir;
 * paylaşım yalnızca kullanıcı son "Paylaş" düğmesine bastığında yapılır.
 */
export function InstagramPublish({ post }: { post: Post }) {
  const [phase, setPhase] = useState<Phase>({ kind: "closed" });

  const slides = post.format === "tekli" ? post.slides.slice(0, 1) : post.slides;
  const caption = captionOf(post);
  const size = slides[0]?.size;
  const problems = [
    slides.length === 0 ? "İçerikte slayt yok." : null,
    post.format === "carousel" && slides.length < 2 ? "Carousel en az 2 slayt içermeli." : null,
    slides.length > 10 ? "Instagram carousel'i en fazla 10 slayt olabilir." : null,
    size === "hikaye" ? "Hikâye boyutu (9:16) gönderi olarak paylaşılamaz; stüdyoda kare veya dikey boyut seç." : null,
    caption.length > CAPTION_LIMIT ? `Açıklama ve hashtag'ler ${CAPTION_LIMIT} karakteri aşıyor.` : null,
  ].filter((item): item is string => Boolean(item));

  async function open() {
    setPhase({ kind: "review", status: null });
    const status = await getInstagramStatus();
    setPhase((current) => (current.kind === "review" ? { kind: "review", status } : current));
  }

  async function publish(status: InstagramStatus | null) {
    const batch = crypto.randomUUID();
    try {
      for (const [index, slide] of slides.entries()) {
        setPhase({ kind: "working", text: `Slaytlar hazırlanıyor (${index + 1}/${slides.length})…` });
        const jpeg = await slideToJpeg(slide);
        const upload = await uploadPublishImage(post.id, batch, index, jpeg);
        if (upload.error) throw new Error(upload.error);
      }
      setPhase({ kind: "working", text: "Instagram'a gönderiliyor… Bu 30-60 saniye sürebilir, sayfayı kapatma." });
      const result = await publishPostToInstagram(post.id, batch, slides.length);
      if (!result.ok) throw new Error(result.error ?? "Instagram'da paylaşılamadı.");
      setPhase({ kind: "done", permalink: result.permalink ?? "", captionOk: result.captionOk, warning: result.error });
    } catch (error) {
      setPhase({
        kind: "error",
        text: error instanceof Error ? error.message : "Instagram'da paylaşılamadı.",
        status,
      });
    }
  }

  if (phase.kind === "closed") {
    return (
      <button type="button" onClick={() => void open()} className={buttonStyles({ size: "sm" })}>
        <Icon name="send" className="size-3.5" />
        Instagram&apos;da paylaş
      </button>
    );
  }

  const status = phase.kind === "review" || phase.kind === "error" ? phase.status : null;
  const ratio = size ? `${canvasSizes[size].width} / ${canvasSizes[size].height}` : "1 / 1";

  return (
    <div className="basis-full space-y-4 rounded-lg border border-accent/30 bg-accent/5 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-ink">Instagram&apos;da paylaş</p>
          <p className="text-xs text-muted">
            Aşağıdaki görseller ve açıklama kulüp hesabında herkese açık olarak paylaşılacak.
          </p>
        </div>
        {phase.kind !== "working" && (
          <button
            type="button"
            onClick={() => setPhase({ kind: "closed" })}
            className={buttonStyles({ variant: "ghost", size: "sm" })}
          >
            Kapat
          </button>
        )}
      </div>

      {phase.kind !== "done" && (
        <>
          <ul className="flex gap-2 overflow-x-auto pb-1">
            {slides.map((slide, index) => (
              <li
                key={index}
                className="w-28 shrink-0 overflow-hidden rounded border border-line"
                style={{ aspectRatio: ratio }}
              >
                <DesignStage slide={slide} fill />
              </li>
            ))}
          </ul>
          <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-md border border-line bg-surface p-3 font-sans text-xs leading-relaxed text-ink">
            {caption || "(Açıklama yok)"}
          </pre>
        </>
      )}

      {phase.kind === "review" && (
        <p className="text-xs text-ink">
          {status === null
            ? "Instagram hesabı kontrol ediliyor…"
            : status.connected
              ? `Hesap: @${status.username}${status.accountType ? ` · ${status.accountType}` : ""}`
              : `Instagram bağlı değil: ${status.reason}`}
        </p>
      )}

      {problems.length > 0 && phase.kind === "review" && (
        <ul className="list-inside list-disc text-xs text-[#a2452f]">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      )}

      {phase.kind === "working" && (
        <p role="status" className="flex items-center gap-2 text-sm text-ink">
          <span className="size-2 animate-pulse rounded-full bg-accent" aria-hidden="true" />
          {phase.text}
        </p>
      )}

      {phase.kind === "error" && (
        <p role="alert" className="rounded-md border border-[#a2452f]/20 bg-[#f7e6e1] px-3 py-2 text-sm text-[#a2452f]">
          {phase.text}
        </p>
      )}

      {phase.kind === "done" && (
        <div role="status" className="space-y-2 text-sm text-ink">
          <p className="font-medium">Gönderi Instagram&apos;da paylaşıldı.</p>
          {phase.permalink && (
            <a href={phase.permalink} target="_blank" rel="noreferrer" className="text-accent underline">
              Gönderiyi Instagram&apos;da aç
            </a>
          )}
          {phase.captionOk === false && (
            <p className="text-xs text-[#94651d]">
              Instagram&apos;daki açıklama gönderilenden farklı görünüyor; gönderiyi açıp kontrol et.
            </p>
          )}
          {phase.warning && <p className="text-xs text-[#94651d]">{phase.warning}</p>}
        </div>
      )}

      {(phase.kind === "review" || phase.kind === "error") && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void publish(status)}
            disabled={!status?.connected || problems.length > 0}
            className={buttonStyles({ size: "sm" })}
          >
            <Icon name="send" className="size-3.5" />
            {phase.kind === "error" ? "Tekrar dene" : "Paylaş"}
          </button>
          <button
            type="button"
            onClick={() => setPhase({ kind: "closed" })}
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            Vazgeç
          </button>
        </div>
      )}
    </div>
  );
}
