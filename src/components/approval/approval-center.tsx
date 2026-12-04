"use client";

import { useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import { formatDate, toIstanbulInputValue } from "@/lib/format";
import { decidePost, updatePostReview } from "@/lib/posts/actions";
import { CAPTION_LIMIT, postFormatLabels, postSourceLabels, type Post, type PostSource } from "@/lib/posts/types";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { inputStyles } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { HashtagEditor } from "@/components/posts/hashtag-editor";
import { InstagramPreview } from "@/components/posts/instagram-preview";

type Filter = PostSource | "tumu";

const filters: { id: Filter; label: string }[] = [
  { id: "tumu", label: "Tümü" },
  { id: "ai-haber", label: "AI Haberlerinden" },
  { id: "manuel", label: "Manuel İçerikler" },
];

type ApprovalCenterProps = {
  items: Post[];
  canDecide: boolean;
};

export function ApprovalCenter({ items, canDecide }: ApprovalCenterProps) {
  const [filter, setFilter] = useState<Filter>("tumu");
  const [selectedId, setSelectedId] = useState(items[0]?.id ?? null);
  const [rejecting, setRejecting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [rejectNote, setRejectNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const visible = filter === "tumu" ? items : items.filter((item) => item.source === filter);
  const selected = items.find((item) => item.id === selectedId) ?? null;

  function select(id: string) {
    setSelectedId(id);
    setRejecting(false);
    setEditing(false);
    setRejectNote("");
    setError(null);
  }

  function run(action: () => Promise<{ error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.error) setError(result.error);
      else {
        setRejecting(false);
        setEditing(false);
        setRejectNote("");
      }
    });
  }

  if (items.length === 0) {
    return <Card className="text-center text-sm text-muted">Onay bekleyen içerik bulunmuyor.</Card>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {filters.map((option) => {
            const count = option.id === "tumu" ? items.length : items.filter((item) => item.source === option.id).length;
            const active = filter === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setFilter(option.id)}
                aria-pressed={active}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium",
                  active ? "border-accent bg-accent text-white" : "border-line bg-surface text-ink hover:bg-subtle",
                )}
              >
                {option.label}
                <span className={cn("tabular-nums", active ? "text-white/80" : "text-muted")}>{count}</span>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-muted">{items.length} içerik inceleme bekliyor</p>

        <Card padded={false}>
          <ul className="divide-y divide-line">
            {visible.map((item) => {
              const active = item.id === selectedId;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => select(item.id)}
                    aria-current={active ? "true" : undefined}
                    className={cn(
                      "flex w-full flex-col gap-1.5 px-4 py-3.5 text-left",
                      active ? "bg-subtle" : "hover:bg-subtle/50",
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <Badge tone={item.source === "ai-haber" ? "accent" : "neutral"}>
                        {item.source === "ai-haber" && <Icon name="sparkles" className="size-3" />}
                        {postSourceLabels[item.source]}
                      </Badge>
                    </span>
                    <span className="text-sm font-medium text-ink">{item.title}</span>
                    <span className="text-xs text-muted">
                      {item.author} · {formatDate(item.createdAt, "dateTime")}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      {selected && (
        <ReviewPanel
          key={selected.id}
          post={selected}
          canDecide={canDecide}
          rejecting={rejecting}
          editing={editing}
          rejectNote={rejectNote}
          error={error}
          pending={pending}
          onRejectNote={setRejectNote}
          onRejecting={setRejecting}
          onEditing={setEditing}
          onRun={run}
        />
      )}
    </div>
  );
}

type ReviewPanelProps = {
  post: Post;
  canDecide: boolean;
  rejecting: boolean;
  editing: boolean;
  rejectNote: string;
  error: string | null;
  pending: boolean;
  onRejectNote: (value: string) => void;
  onRejecting: (value: boolean) => void;
  onEditing: (value: boolean) => void;
  onRun: (action: () => Promise<{ error?: string }>) => void;
};

function ReviewPanel({
  post,
  canDecide,
  rejecting,
  editing,
  rejectNote,
  error,
  pending,
  onRejectNote,
  onRejecting,
  onEditing,
  onRun,
}: ReviewPanelProps) {
  const [title, setTitle] = useState(post.title);
  const [caption, setCaption] = useState(post.caption);
  const [hashtags, setHashtags] = useState(post.hashtags);
  const [publishAt, setPublishAt] = useState(post.publishAt ? toIstanbulInputValue(post.publishAt) : "");

  const previewTitle = editing ? title : post.title;
  const previewCaption = editing ? caption : post.caption;
  const previewHashtags = editing ? hashtags : post.hashtags;

  function saveEdits() {
    onRun(() => updatePostReview(post.id, { title, caption, hashtags, publishAt }));
  }

  function approve() {
    onRun(() => decidePost(post.id, "approve", { publishAt }));
  }

  return (
    <Card className="grid gap-6 xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <InstagramPreview
          title={previewTitle}
          caption={previewCaption}
          hashtags={previewHashtags}
          format={post.format}
          design={post.slides}
          slideCount={post.slideCount}
        />

      <div className="flex flex-col">
        <div className="flex items-center gap-2">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-accent">İnceleme</p>
          {post.aiGenerated && <Badge tone="accent">Yapay zekâ hazırladı</Badge>}
        </div>
        <h2 className="mt-2 font-display text-2xl leading-snug text-ink">{post.title}</h2>

        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-y border-line py-5 text-sm">
          <div>
            <dt className="text-xs text-muted">Kaynak</dt>
            <dd className="mt-0.5 text-ink">{postSourceLabels[post.source]}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Hazırlayan</dt>
            <dd className="mt-0.5 text-ink">{post.author}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Gönderi türü</dt>
            <dd className="mt-0.5 text-ink">
              {postFormatLabels[post.format]}
              {post.format === "carousel" && ` · ${post.slideCount} slayt`}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Oluşturulma</dt>
            <dd className="mt-0.5 text-ink">{formatDate(post.createdAt, "dateTime")}</dd>
          </div>
          {post.news && (
            <div className="col-span-2">
              <dt className="text-xs text-muted">Orijinal kaynak</dt>
              <dd className="mt-0.5">
                <a
                  href={post.news.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-start gap-1 text-ink hover:text-accent"
                >
                  {post.news.title} — {post.news.name}
                  <Icon name="external-link" className="mt-1 size-3 shrink-0" />
                </a>
              </dd>
            </div>
          )}
          {post.news?.summary && (
            <div className="col-span-2">
              <dt className="text-xs text-muted">Haber özeti</dt>
              <dd className="mt-0.5 leading-relaxed text-ink">{post.news.summary}</dd>
            </div>
          )}
        </dl>

        {editing && (
          <div className="mt-5 space-y-4">
            <label className="block text-sm font-medium text-ink" htmlFor="review-title">
              Başlık
            </label>
            <input id="review-title" value={title} onChange={(event) => setTitle(event.target.value)} className={inputStyles} />

            <label className="block text-sm font-medium text-ink" htmlFor="review-caption">
              Açıklama metni
            </label>
            <textarea
              id="review-caption"
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              rows={6}
              className={cn(inputStyles, "resize-y leading-relaxed")}
            />
            <p className={cn("text-xs text-muted", caption.length > CAPTION_LIMIT && "text-[#a2452f]")}>
              {caption.length.toLocaleString("tr-TR")} / {CAPTION_LIMIT.toLocaleString("tr-TR")} karakter
            </p>

            <p className="text-sm font-medium text-ink">Hashtag&apos;ler</p>
            <HashtagEditor id="review-hashtags" value={hashtags} onChange={setHashtags} />

            <label className="block text-sm font-medium text-ink" htmlFor="review-publish-at">
              Yayın zamanı
            </label>
            <input
              id="review-publish-at"
              type="datetime-local"
              value={publishAt}
              onChange={(event) => setPublishAt(event.target.value)}
              className={cn(inputStyles, "max-w-64")}
            />
          </div>
        )}

        <div className="mt-5 flex-1 space-y-3">
          {post.slides.length > 0 && !editing && (
            <ol className="space-y-2 text-sm">
              {post.slides.map((slide, index) => (
                <li key={index} className="rounded-lg border border-line px-3 py-2">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted">Slayt {index + 1}</p>
                  <p className="mt-0.5 font-medium text-ink">{slide.title}</p>
                  {slide.body && <p className="mt-0.5 text-muted">{slide.body}</p>}
                </li>
              ))}
            </ol>
          )}

          {rejecting && (
            <div className="space-y-3">
              <label htmlFor="reject-note" className="text-sm font-medium text-ink">
                Red gerekçesi <span className="font-normal text-muted">(isteğe bağlı)</span>
              </label>
              <textarea
                id="reject-note"
                value={rejectNote}
                onChange={(event) => onRejectNote(event.target.value)}
                rows={3}
                placeholder="Örn. Görsel kalitesi düşük, metin kısaltılmalı…"
                className={inputStyles}
              />
            </div>
          )}

          {!canDecide && (
            <p className="text-sm leading-relaxed text-muted">
              Bu içeriği inceleyebilirsin; onaylama ve reddetme kararlarını Editör, Admin ve Ana Admin verebilir.
            </p>
          )}

          {!editing && !rejecting && canDecide && (
            <div className="space-y-3">
              <label className="block text-sm font-medium text-ink" htmlFor="approve-publish-at">
                Yayın zamanı
              </label>
              <input
                id="approve-publish-at"
                type="datetime-local"
                value={publishAt}
                onChange={(event) => setPublishAt(event.target.value)}
                className={cn(inputStyles, "max-w-64")}
              />
              <p className="text-sm leading-relaxed text-muted">
                Onaylanan içerik seçilen tarihte yayınlanmak üzere takvime eklenir; onaylanmayan içerik hiçbir koşulda
                yayınlanmaz.
              </p>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg border border-[#a2452f]/20 bg-[#f7e6e1] px-4 py-3 text-sm text-[#a2452f]">
              {error}
            </p>
          )}
        </div>

        {canDecide && (
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            {editing ? (
              <>
                <button type="button" onClick={() => onEditing(false)} className={buttonStyles({ variant: "ghost" })}>
                  Vazgeç
                </button>
                <button type="button" onClick={saveEdits} disabled={pending} className={buttonStyles()}>
                  <Icon name="save" className="size-4" />
                  {pending ? "Kaydediliyor…" : "Değişiklikleri Kaydet"}
                </button>
              </>
            ) : rejecting ? (
              <>
                <button type="button" onClick={() => onRejecting(false)} className={buttonStyles({ variant: "ghost" })}>
                  Vazgeç
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => onRun(() => decidePost(post.id, "reject", { note: rejectNote }))}
                  className={buttonStyles({ variant: "danger" })}
                >
                  {pending ? "Kaydediliyor…" : "Reddet"}
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => onEditing(true)} className={buttonStyles({ variant: "ghost" })}>
                  <Icon name="pen-square" className="size-4" />
                  Düzenle
                </button>
                <button type="button" onClick={() => onRejecting(true)} className={buttonStyles({ variant: "secondary" })}>
                  <Icon name="x" className="size-4" />
                  Reddet
                </button>
                <button type="button" onClick={approve} disabled={pending} className={buttonStyles()}>
                  <Icon name="check" className="size-4" />
                  {pending ? "Kaydediliyor…" : "Onayla"}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
