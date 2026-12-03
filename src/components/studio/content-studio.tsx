"use client";

import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { cn } from "@/lib/cn";
import { getNewsById, type NewsItem } from "@/lib/mock/news";
import { postFormatLabels, type PostFormat } from "@/lib/mock/posts";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, inputStyles } from "@/components/ui/field";
import { Icon, type IconName } from "@/components/ui/icon";
import { InstagramPreview } from "@/components/posts/instagram-preview";

const CAPTION_LIMIT = 2200;
const HASHTAG_LIMIT = 30;
const CAROUSEL_LIMIT = 10;

const formatOptions: { id: PostFormat; icon: IconName; description: string }[] = [
  { id: "tekli", icon: "square", description: "Tek görselli gönderi" },
  { id: "carousel", icon: "layers", description: `2–${CAROUSEL_LIMIT} görsel, kaydırmalı` },
];

type UploadedImage = { id: string; url: string; name: string };
type Notice = { tone: "success" | "info"; text: string };

function parseHashtags(input: string) {
  const tags = input
    .split(/[\s,]+/)
    .map((tag) => tag.replace(/^#+/, "").trim())
    .filter(Boolean)
    .map((tag) => `#${tag}`);
  return Array.from(new Set(tags));
}

export function ContentStudio() {
  const searchParams = useSearchParams();
  const newsId = searchParams.get("haber");
  const sourceNews = newsId ? getNewsById(newsId) : undefined;

  return <StudioEditor key={sourceNews?.id ?? "yeni"} sourceNews={sourceNews} />;
}

function StudioEditor({ sourceNews }: { sourceNews?: NewsItem }) {
  const [title, setTitle] = useState(sourceNews?.title ?? "");
  const [caption, setCaption] = useState(
    sourceNews ? `${sourceNews.summary}\n\nKaynak: ${sourceNews.source}` : "",
  );
  const [hashtagInput, setHashtagInput] = useState(sourceNews ? "#teknoloji #rotametakariyer" : "");
  const [format, setFormat] = useState<PostFormat>("tekli");
  const [images, setImages] = useState<UploadedImage[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [dragging, setDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const nextImageId = useRef(0);
  const objectUrls = useRef(new Set<string>());

  useEffect(() => {
    const urls = objectUrls.current;
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const hashtags = parseHashtags(hashtagInput);
  const imageLimit = format === "carousel" ? CAROUSEL_LIMIT : 1;

  function release(image: UploadedImage) {
    URL.revokeObjectURL(image.url);
    objectUrls.current.delete(image.url);
  }

  function addFiles(fileList: FileList | null) {
    const files = Array.from(fileList ?? []).filter((file) => file.type.startsWith("image/"));
    if (files.length === 0) return;

    const added = files.map((file) => {
      const url = URL.createObjectURL(file);
      objectUrls.current.add(url);
      return { id: `gorsel-${nextImageId.current++}`, url, name: file.name };
    });
    const merged = format === "carousel" ? [...images, ...added] : added;
    const kept = merged.slice(0, imageLimit);
    [...images, ...added].filter((image) => !kept.includes(image)).forEach(release);

    setImages(kept);
    if (merged.length > imageLimit && format === "carousel") {
      setNotice({ tone: "info", text: `Carousel en fazla ${CAROUSEL_LIMIT} görsel içerebilir.` });
    }
  }

  function removeImage(id: string) {
    const image = images.find((item) => item.id === id);
    if (image) release(image);
    setImages(images.filter((item) => item.id !== id));
  }

  function changeFormat(next: PostFormat) {
    setFormat(next);
    if (next === "tekli" && images.length > 1) {
      images.slice(1).forEach(release);
      setImages(images.slice(0, 1));
      setNotice({ tone: "info", text: "Tekli gönderide yalnızca ilk görsel korundu." });
    }
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    addFiles(event.dataTransfer.files);
  }

  function validateForApproval() {
    const problems: string[] = [];
    if (!title.trim()) problems.push("Gönderi başlığını girin.");
    if (!caption.trim()) problems.push("Açıklama metnini girin.");
    if (caption.length > CAPTION_LIMIT) problems.push(`Açıklama en fazla ${CAPTION_LIMIT} karakter olabilir.`);
    if (hashtags.length > HASHTAG_LIMIT) problems.push(`En fazla ${HASHTAG_LIMIT} hashtag kullanılabilir.`);
    if (images.length === 0) problems.push("En az bir görsel yükleyin.");
    if (format === "carousel" && images.length === 1) problems.push("Carousel için en az 2 görsel yükleyin.");
    return problems;
  }

  function saveDraft() {
    if (!title.trim() && !caption.trim()) {
      setErrors(["Taslak kaydetmek için en azından başlık veya açıklama girin."]);
      setNotice(null);
      return;
    }
    setErrors([]);
    setNotice({
      tone: "success",
      text: "Taslak kaydedildi. Veritabanı bağlantısı henüz olmadığı için sayfa yenilenince kaybolur.",
    });
  }

  function submitForApproval() {
    const problems = validateForApproval();
    setErrors(problems);
    if (problems.length > 0) {
      setNotice(null);
      return;
    }
    setNotice({
      tone: "success",
      text: "İçerik onaya gönderildi. Yönetici onayından sonra yayın takvimine eklenecek. (Temsili işlem)",
    });
  }

  function improveWithAi() {
    setNotice({
      tone: "info",
      text: "AI ile metin geliştirme, Claude API entegrasyonu tamamlandığında kullanılabilecek.",
    });
  }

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

        <Field label="Gönderi başlığı" htmlFor="title" hint="Instagram'da görünmez; ekip içi takip ve onay süreci için kullanılır.">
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
            <button type="button" onClick={improveWithAi} className={buttonStyles({ variant: "ghost", size: "sm" })}>
              <Icon name="sparkles" className="size-3.5 text-accent" />
              AI ile metni geliştir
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

        <Field
          label="Hashtag'ler"
          htmlFor="hashtags"
          hint={
            <span className={cn(hashtags.length > HASHTAG_LIMIT && "text-[#a2452f]")}>
              Boşluk veya virgülle ayır · {hashtags.length} / {HASHTAG_LIMIT}
            </span>
          }
        >
          <input
            id="hashtags"
            value={hashtagInput}
            onChange={(event) => setHashtagInput(event.target.value)}
            placeholder="#kariyer #teknoloji #rotametakariyer"
            className={inputStyles}
          />
        </Field>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <p className="text-sm font-medium text-ink">Görseller</p>
            <span className="text-xs text-muted tabular-nums">
              {images.length} / {imageLimit}
            </span>
          </div>

          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={cn(
              "flex flex-col items-center justify-center rounded-lg border border-dashed px-4 py-8 text-center",
              dragging ? "border-accent bg-accent/5" : "border-sand bg-background",
            )}
          >
            <Icon name="upload" className="size-6 text-accent" />
            <p className="mt-2 text-sm text-ink">Görselleri buraya sürükle veya</p>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={format === "carousel" && images.length >= imageLimit}
              className={buttonStyles({ variant: "secondary", size: "sm", className: "mt-3" })}
            >
              Bilgisayardan seç
            </button>
            <p className="mt-2 text-xs text-muted">JPG veya PNG · Instagram için 1080×1080 önerilir</p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple={format === "carousel"}
              onChange={(event) => {
                addFiles(event.target.files);
                event.target.value = "";
              }}
              className="sr-only"
              tabIndex={-1}
            />
          </div>

          {images.length > 0 && (
            <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5">
              {images.map((image, position) => (
                <li key={image.id} className="relative aspect-square overflow-hidden rounded-lg border border-line">
                  <Image src={image.url} alt={image.name} fill unoptimized className="object-cover" />
                  <span className="absolute left-1.5 top-1.5 rounded bg-white/90 px-1.5 text-[10px] font-medium text-ink">
                    {position + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeImage(image.id)}
                    aria-label={`${image.name} görselini kaldır`}
                    className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-white/90 text-ink hover:text-[#a2452f]"
                  >
                    <Icon name="x" className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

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
              notice.tone === "success"
                ? "border-[#56703f]/20 bg-[#eef2e8] text-[#56703f]"
                : "border-line bg-subtle text-ink",
            )}
          >
            {notice.text}
          </p>
        )}

        <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
          <button type="button" onClick={saveDraft} className={buttonStyles({ variant: "secondary" })}>
            <Icon name="save" className="size-4" />
            Taslak Kaydet
          </button>
          <button type="button" onClick={submitForApproval} className={buttonStyles()}>
            <Icon name="send" className="size-4" />
            Onaya Gönder
          </button>
        </div>
      </Card>

      <aside className="lg:sticky lg:top-24">
        <p className="mb-3 text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Instagram önizlemesi</p>
        <InstagramPreview
          title={title}
          caption={caption}
          hashtags={hashtags}
          format={format}
          images={images.map((image) => image.url)}
          slideCount={format === "carousel" ? 2 : 1}
        />
        <p className="mt-3 text-center text-xs text-muted">
          İçerik, yönetici onayı olmadan yayınlanmaz.
        </p>
      </aside>
    </div>
  );
}
