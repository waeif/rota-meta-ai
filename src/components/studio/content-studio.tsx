"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import type { NewsItem } from "@/lib/news/types";
import { generatePostDraft, improveCaption, type AiDraft } from "@/lib/ai/actions";
import { savePost } from "@/lib/posts/actions";
import { createSlide, describeSlide, type SlideDesign } from "@/lib/posts/design";
import { CAPTION_LIMIT, HASHTAG_LIMIT, postFormatLabels, type PostFormat } from "@/lib/posts/types";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, inputStyles } from "@/components/ui/field";
import { Icon, type IconName } from "@/components/ui/icon";
import { HashtagEditor } from "@/components/posts/hashtag-editor";
import { InstagramPreview } from "@/components/posts/instagram-preview";
import { DesignEditor } from "./design-editor";

const CAROUSEL_LIMIT = 10;

const formatOptions: { id: PostFormat; icon: IconName; description: string }[] = [
  { id: "tekli", icon: "square", description: "Tek slaytlık gönderi" },
  { id: "carousel", icon: "layers", description: `2–${CAROUSEL_LIMIT} slayt, kaydırmalı` },
];

type Notice = { tone: "success" | "info"; text: string; link?: boolean; undo?: boolean };

type Snapshot = { title: string; caption: string; hashtags: string[]; slides: SlideDesign[] };

/** Açıklamadaki "Görsel:" atıf satırlarını korumak için ayırır. */
function creditLines(caption: string) {
  return caption.split("\n").filter((line) => line.trim().startsWith("Görsel:"));
}

function withHeadings(slides: SlideDesign[], heading: string, detail: string) {
  return slides.map((slide, position) => {
    if (position !== 0) return slide;
    const detailId =
      slide.elements.find((item) => item.kind === "text" && item.role === "aciklama")?.id ??
      slide.elements.find((item) => item.kind === "text" && item.role === "alt-baslik")?.id;
    return describeSlide({
      ...slide,
      elements: slide.elements.map((item) => {
        if (item.kind !== "text") return item;
        if (item.role === "baslik" && heading) return { ...item, text: heading };
        if (item.id === detailId && detail) return { ...item, text: detail };
        return item;
      }),
    });
  });
}

type StudioProps = { sourceNews?: NewsItem; defaultHashtags?: string[] };

export function ContentStudio({ sourceNews, defaultHashtags = [] }: StudioProps) {
  return <StudioEditor key={sourceNews?.id ?? "yeni"} sourceNews={sourceNews} defaultHashtags={defaultHashtags} />;
}

function StudioEditor({ sourceNews, defaultHashtags = [] }: StudioProps) {
  const [title, setTitle] = useState(sourceNews?.title ?? "");
  const [caption, setCaption] = useState(sourceNews ? `${sourceNews.summary}\n\nKaynak: ${sourceNews.source}` : "");
  const [hashtags, setHashtags] = useState<string[]>(() =>
    Array.from(new Set([...defaultHashtags, ...(sourceNews ? ["#teknoloji"] : [])])).slice(0, HASHTAG_LIMIT),
  );
  const [postId, setPostId] = useState<string>();
  const [saving, startSaving] = useTransition();
  const [format, setFormat] = useState<PostFormat>("tekli");
  const [slides, setSlides] = useState<SlideDesign[]>(() => [
    createSlide("sade", "dikey", sourceNews?.title || "Başlık buraya", sourceNews?.summary || ""),
  ]);
  const [slideIndex, setSlideIndex] = useState(0);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [aiBusy, startAi] = useTransition();
  const [undo, setUndo] = useState<Snapshot | null>(null);

  function changeFormat(next: PostFormat) {
    setFormat(next);
    setSlides((current) => {
      if (next === "tekli") return current.slice(0, 1);
      if (current.length >= 2) return current;
      const size = current[0]?.size ?? "dikey";
      return [...current, createSlide("sade", size, "İkinci slayt", "")];
    });
    setSlideIndex(0);
  }

  function validateForApproval() {
    const problems: string[] = [];
    if (!title.trim()) problems.push("Gönderi başlığını girin.");
    if (!caption.trim()) problems.push("Açıklama metnini girin.");
    if (caption.length > CAPTION_LIMIT) problems.push(`Açıklama en fazla ${CAPTION_LIMIT} karakter olabilir.`);
    if (hashtags.length > HASHTAG_LIMIT) problems.push(`En fazla ${HASHTAG_LIMIT} hashtag kullanılabilir.`);
    return problems;
  }

  function persist(submit: boolean) {
    const problems = submit ? validateForApproval() : title.trim() ? [] : ["Taslak kaydetmek için başlık girin."];
    const weight = JSON.stringify(slides).length;
    if (weight > 5_500_000) problems.push("Tasarım çok büyük. Daha az fotoğraf kullan veya bir slayt sil.");
    setErrors(problems);
    if (problems.length > 0) {
      setNotice(null);
      return;
    }

    const visibleSlides = format === "carousel" ? slides : slides.slice(0, 1);
    startSaving(async () => {
      const result = await savePost({
        id: postId,
        title,
        caption,
        hashtags,
        format,
        slides: visibleSlides,
        newsId: sourceNews?.id,
        submit,
      });
      if (result.error || !result.id) {
        setErrors([result.error ?? "İçerik kaydedilemedi. Tekrar dene."]);
        setNotice(null);
        return;
      }
      setPostId(result.id);
      setNotice(
        submit
          ? {
              tone: "success",
              text: "İçerik Onay Merkezi'ne gönderildi. Yönetici onayından sonra yayın takvimine eklenecek.",
              link: true,
            }
          : { tone: "success", text: "Taslak, tasarımıyla birlikte kaydedildi." },
      );
    });
  }

  function addCredit(credit: string) {
    setCaption((current) => {
      if (current.includes(credit)) return current;
      const base = current.trimEnd();
      return base ? `${base}\n\n${credit}` : credit;
    });
  }

  function remember() {
    setUndo({ title, caption, hashtags, slides });
  }

  function applyDraft(draft: AiDraft) {
    const credits = creditLines(caption).filter((line) => !draft.caption.includes(line));
    const sourceLine = sourceNews ? `Kaynak: ${sourceNews.source}` : "";
    const parts = [draft.caption, sourceLine, ...credits].filter(Boolean);
    setTitle(draft.title || title);
    setCaption(parts.join("\n\n").slice(0, CAPTION_LIMIT));
    setHashtags((current) => Array.from(new Set([...current, ...draft.hashtags])).slice(0, HASHTAG_LIMIT));
    setSlides((current) => withHeadings(current, draft.slideHeading, draft.slideDetail));
  }

  function prepareWithAi() {
    setErrors([]);
    startAi(async () => {
      const notes = [title, sourceNews ? "" : caption].filter(Boolean).join("\n");
      const result = await generatePostDraft({ newsId: sourceNews?.id, notes });
      if (result.error || !result.draft) {
        setNotice(null);
        setErrors([result.error ?? "Yapay zekâ taslak hazırlayamadı."]);
        return;
      }
      remember();
      applyDraft(result.draft);
      setNotice({
        tone: "info",
        text: "Yapay zekâ bir taslak hazırladı. Bilgileri kontrol et; hiçbir içerik onaysız yayınlanmaz.",
        undo: true,
      });
    });
  }

  function improveWithAi() {
    setErrors([]);
    startAi(async () => {
      const result = await improveCaption({ caption, title });
      if (result.error || !result.caption) {
        setNotice(null);
        setErrors([result.error ?? "Açıklama geliştirilemedi."]);
        return;
      }
      remember();
      setCaption(result.caption);
      setNotice({ tone: "info", text: "Açıklama yapay zekâ ile düzenlendi. Kontrol edip gerekirse değiştir.", undo: true });
    });
  }

  function restore() {
    if (!undo) return;
    setTitle(undo.title);
    setCaption(undo.caption);
    setHashtags(undo.hashtags);
    setSlides(undo.slides);
    setUndo(null);
    setNotice({ tone: "info", text: "Yapay zekâdan önceki hâline döndü." });
  }

  const previewSlides = format === "carousel" ? slides : slides.slice(0, 1);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <Card className="space-y-6">
        {sourceNews && (
          <div className="rounded-lg border border-line bg-subtle px-4 py-3 text-sm">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-accent">Haberden oluşturuldu</p>
            <p className="mt-1 text-ink">{sourceNews.title}</p>
            <a
              href={sourceNews.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-xs text-muted hover:text-accent"
            >
              {sourceNews.source}
              <Icon name="external-link" className="size-3" />
            </a>
          </div>
        )}

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-ink">Gönderi türü</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {formatOptions.map((option) => {
              const active = format === option.id;
              return (
                <label
                  key={option.id}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3",
                    active ? "border-accent bg-accent/5" : "border-line hover:bg-subtle/60",
                  )}
                >
                  <input
                    type="radio"
                    name="format"
                    value={option.id}
                    checked={active}
                    onChange={() => changeFormat(option.id)}
                    className="sr-only"
                  />
                  <Icon name={option.icon} className={cn("size-5", active ? "text-accent" : "text-muted")} />
                  <span>
                    <span className="block text-sm font-medium text-ink">{postFormatLabels[option.id]}</span>
                    <span className="block text-xs text-muted">{option.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <DesignEditor
          slides={slides}
          index={slideIndex}
          format={format}
          onSlides={setSlides}
          onIndex={setSlideIndex}
          onCredit={addCredit}
        />

        <Field
          label="Gönderi başlığı"
          htmlFor="title"
          hint="Instagram'da görünmez; ekip içi takip ve onay süreci için kullanılır."
          aside={
            <button
              type="button"
              onClick={prepareWithAi}
              disabled={aiBusy}
              className={buttonStyles({ variant: "ghost", size: "sm" })}
            >
              <Icon name="sparkles" className="size-3.5 text-accent" />
              {aiBusy ? "Hazırlanıyor…" : sourceNews ? "AI ile haberden hazırla" : "AI ile hazırla"}
            </button>
          }
        >
          <input
            id="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Örn. Kariyer Günleri 2026 duyurusu"
            className={inputStyles}
          />
        </Field>

        <Field
          label="Açıklama metni"
          htmlFor="caption"
          aside={
            <button
              type="button"
              onClick={improveWithAi}
              disabled={aiBusy}
              className={buttonStyles({ variant: "ghost", size: "sm" })}
            >
              <Icon name="sparkles" className="size-3.5 text-accent" />
              {aiBusy ? "Çalışıyor…" : "AI ile metni geliştir"}
            </button>
          }
          hint={
            <span className={cn(caption.length > CAPTION_LIMIT && "text-[#a2452f]")}>
              {caption.length.toLocaleString("tr-TR")} / {CAPTION_LIMIT.toLocaleString("tr-TR")} karakter
            </span>
          }
        >
          <textarea
            id="caption"
            value={caption}
            onChange={(event) => setCaption(event.target.value)}
            rows={7}
            placeholder="Gönderinin açıklama metnini yaz…"
            className={cn(inputStyles, "resize-y leading-relaxed")}
          />
        </Field>

        <Field label="Hashtag'ler" htmlFor="hashtags">
          <HashtagEditor id="hashtags" value={hashtags} onChange={setHashtags} />
        </Field>

        {errors.length > 0 && (
          <div role="alert" className="rounded-lg border border-[#a2452f]/20 bg-[#f7e6e1] px-4 py-3 text-sm text-[#a2452f]">
            <ul className="list-inside list-disc space-y-0.5">
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        )}

        {notice && (
          <p
            role="status"
            className={cn(
              "rounded-lg border px-4 py-3 text-sm",
              notice.tone === "success" ? "border-[#56703f]/20 bg-[#eef2e8] text-[#56703f]" : "border-line bg-subtle text-ink",
            )}
          >
            {notice.text}
            {notice.undo && undo && (
              <>
                {" "}
                <button type="button" onClick={restore} className="font-medium underline underline-offset-2">
                  Geri al
                </button>
              </>
            )}
            {notice.link && (
              <>
                {" "}
                <Link href="/onay-merkezi" className="font-medium underline underline-offset-2">
                  Onay Merkezi&apos;ni aç
                </Link>
              </>
            )}
          </p>
        )}

        <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => persist(false)} disabled={saving} className={buttonStyles({ variant: "secondary" })}>
            <Icon name="save" className="size-4" />
            Taslak Kaydet
          </button>
          <button type="button" onClick={() => persist(true)} disabled={saving} className={buttonStyles()}>
            <Icon name="send" className="size-4" />
            {saving ? "Kaydediliyor…" : "Onaya Gönder"}
          </button>
        </div>
      </Card>

      <aside className="lg:sticky lg:top-24">
        <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Instagram önizlemesi</p>
        <InstagramPreview title={title} caption={caption} hashtags={hashtags} format={format} design={previewSlides} />
        <p className="mt-3 text-center text-xs text-muted">İçerik, yönetici onayı olmadan yayınlanmaz.</p>
      </aside>
    </div>
  );
}
