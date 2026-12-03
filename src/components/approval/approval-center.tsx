"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { getNewsById } from "@/lib/mock/news";
import { postFormatLabels, postSourceLabels, type Post, type PostSource } from "@/lib/mock/posts";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { inputStyles } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { InstagramPreview } from "@/components/posts/instagram-preview";
import { PostStatusBadge } from "@/components/posts/post-status-badge";

type Decision = { status: "planlandi" | "reddedildi"; note?: string };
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
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [selectedId, setSelectedId] = useState(items[0]?.id ?? null);
  const [rejecting, setRejecting] = useState(false);
  const [rejectNote, setRejectNote] = useState("");

  const visible = filter === "tumu" ? items : items.filter((item) => item.source === filter);
  const selected = items.find((item) => item.id === selectedId) ?? null;
  const decision = selected ? decisions[selected.id] : undefined;
  const pendingCount = items.filter((item) => !decisions[item.id]).length;
  const sourceNews = selected?.newsId ? getNewsById(selected.newsId) : undefined;

  function select(id: string) {
    setSelectedId(id);
    setRejecting(false);
    setRejectNote("");
  }

  function decide(id: string, next: Decision | null) {
    setDecisions((current) => {
      const updated = { ...current };
      if (next) updated[id] = next;
      else delete updated[id];
      return updated;
    });
    setRejecting(false);
    setRejectNote("");
  }

  if (items.length === 0) {
    return <Card className="text-center text-sm text-muted">Onay bekleyen içerik bulunmuyor.</Card>;
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {filters.map((option) => {
            const count =
              option.id === "tumu" ? items.length : items.filter((item) => item.source === option.id).length;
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

        <p className="text-xs text-muted">{pendingCount} içerik inceleme bekliyor</p>

        <Card padded={false}>
          <ul className="divide-y divide-line">
            {visible.map((item) => {
              const itemDecision = decisions[item.id];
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
                      {itemDecision && <PostStatusBadge status={itemDecision.status} />}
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
        <Card className="grid gap-6 xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
          <InstagramPreview
            key={selected.id}
            title={selected.title}
            caption={selected.caption}
            hashtags={selected.hashtags}
            format={selected.format}
            slideCount={selected.slideCount}
          />

          <div className="flex flex-col">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-accent">İnceleme</p>
            <h2 className="mt-2 font-display text-2xl leading-snug text-ink">{selected.title}</h2>

            <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 border-y border-line py-5 text-sm">
              <div>
                <dt className="text-xs text-muted">Kaynak</dt>
                <dd className="mt-0.5 text-ink">{postSourceLabels[selected.source]}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Hazırlayan</dt>
                <dd className="mt-0.5 text-ink">{selected.author}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Gönderi türü</dt>
                <dd className="mt-0.5 text-ink">
                  {postFormatLabels[selected.format]}
                  {selected.format === "carousel" && ` · ${selected.slideCount} görsel`}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Önerilen yayın</dt>
                <dd className="mt-0.5 text-ink">{formatDate(selected.publishAt, "dateTime")}</dd>
              </div>
              {sourceNews && (
                <div className="col-span-2">
                  <dt className="text-xs text-muted">Kaynak haber</dt>
                  <dd className="mt-0.5">
                    <a
                      href={sourceNews.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-start gap-1 text-ink hover:text-accent"
                    >
                      {sourceNews.title} — {sourceNews.source}
                      <Icon name="external-link" className="mt-1 size-3 shrink-0" />
                    </a>
                  </dd>
                </div>
              )}
            </dl>

            <div className="mt-5 flex-1">
              {decision ? (
                <div
                  role="status"
                  className={cn(
                    "rounded-lg border px-4 py-3 text-sm",
                    decision.status === "planlandi"
                      ? "border-[#56703f]/20 bg-[#eef2e8] text-[#56703f]"
                      : "border-[#a2452f]/20 bg-[#f7e6e1] text-[#a2452f]",
                  )}
                >
                  {decision.status === "planlandi"
                    ? `Onaylandı. İçerik ${formatDate(selected.publishAt, "dateTime")} için yayın takvimine alındı.`
                    : "Reddedildi. İçerik hazırlayan kişiye geri gönderildi."}
                  {decision.note && <p className="mt-1 text-xs">Gerekçe: {decision.note}</p>}
                </div>
              ) : rejecting ? (
                <div className="space-y-3">
                  <label htmlFor="reject-note" className="text-sm font-medium text-ink">
                    Red gerekçesi <span className="font-normal text-muted">(isteğe bağlı)</span>
                  </label>
                  <textarea
                    id="reject-note"
                    value={rejectNote}
                    onChange={(event) => setRejectNote(event.target.value)}
                    rows={3}
                    placeholder="Örn. Görsel kalitesi düşük, metin kısaltılmalı…"
                    className={inputStyles}
                  />
                </div>
              ) : !canDecide ? (
                <p className="text-sm leading-relaxed text-muted">
                  Bu içeriği inceleyebilirsin; onaylama ve reddetme kararlarını yalnızca Admin ve Ana Admin verebilir.
                </p>
              ) : (
                <p className="text-sm leading-relaxed text-muted">
                  İçeriği önizlemede kontrol et. Onaylanan içerik önerilen tarihte yayınlanmak üzere takvime eklenir;
                  onaylanmayan içerik hiçbir koşulda yayınlanmaz.
                </p>
              )}
            </div>

            {canDecide && (
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                {decision ? (
                  <button
                    type="button"
                    onClick={() => decide(selected.id, null)}
                    className={buttonStyles({ variant: "secondary" })}
                  >
                    <Icon name="undo" className="size-4" />
                    Kararı Geri Al
                  </button>
                ) : rejecting ? (
                  <>
                    <button type="button" onClick={() => setRejecting(false)} className={buttonStyles({ variant: "ghost" })}>
                      Vazgeç
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        decide(selected.id, { status: "reddedildi", note: rejectNote.trim() || undefined })
                      }
                      className={buttonStyles({ variant: "danger" })}
                    >
                      Reddet
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" onClick={() => setRejecting(true)} className={buttonStyles({ variant: "secondary" })}>
                      <Icon name="x" className="size-4" />
                      Reddet
                    </button>
                    <button
                      type="button"
                      onClick={() => decide(selected.id, { status: "planlandi" })}
                      className={buttonStyles()}
                    >
                      <Icon name="check" className="size-4" />
                      Onayla
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
