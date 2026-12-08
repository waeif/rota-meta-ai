"use client";

import { useState, useTransition } from "react";
import { formatDate } from "@/lib/format";
import { decidePost } from "@/lib/posts/actions";
import { postStatusMeta, type Post, type PostStatus } from "@/lib/posts/types";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { PostStatusBadge } from "@/components/posts/post-status-badge";
import { InstagramPublish } from "./instagram-publish";

const tabs: { id: PostStatus; label: string }[] = [
  { id: "planlandi", label: "Onaylananlar" },
  { id: "reddedildi", label: "Reddedilenler" },
  { id: "yayinlandi", label: "Yayınlananlar" },
];

type PostDecisionsProps = {
  items: Post[];
  canDecide: boolean;
};

/** Verilmiş kararların listesi; karar buradan geri alınıp içerik tekrar onaya düşürülebilir. */
export function PostDecisions({ items, canDecide }: PostDecisionsProps) {
  const [tab, setTab] = useState<PostStatus>("planlandi");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const visible = items.filter((item) => item.status === tab);

  function reset(id: string) {
    setError(null);
    startTransition(async () => {
      const result = await decidePost(id, "reset");
      if (result.error) setError(result.error);
    });
  }

  return (
    <section className="space-y-4">
      <h2 className="text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Verilen kararlar</h2>

      <div className="flex flex-wrap gap-2">
        {tabs.map((option) => {
          const count = items.filter((item) => item.status === option.id).length;
          const active = tab === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setTab(option.id)}
              aria-pressed={active}
              className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-medium ${
                active ? "border-accent bg-accent text-white" : "border-line bg-surface text-ink hover:bg-subtle"
              }`}
            >
              {option.label}
              <span className={`tabular-nums ${active ? "text-white/80" : "text-muted"}`}>{count}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-[#a2452f]/20 bg-[#f7e6e1] px-4 py-3 text-sm text-[#a2452f]">
          {error}
        </p>
      )}

      {visible.length === 0 ? (
        <Card className="text-center text-sm text-muted">{postStatusMeta[tab].label} durumunda içerik yok.</Card>
      ) : (
        <Card padded={false}>
          <ul className="divide-y divide-line">
            {visible.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4 sm:px-6">
                <div className="min-w-0 flex-1 basis-64">
                  <p className="truncate text-sm font-medium text-ink">{item.title}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    {item.reviewer ? `${item.reviewer} · ` : ""}
                    {item.reviewedAt ? formatDate(item.reviewedAt, "dateTime") : formatDate(item.createdAt, "dateTime")}
                    {item.publishAt ? ` · Yayın: ${formatDate(item.publishAt, "dateTime")}` : ""}
                  </p>
                  {item.reviewNote && <p className="mt-1 text-xs text-[#a2452f]">Gerekçe: {item.reviewNote}</p>}
                </div>
                <PostStatusBadge status={item.status} />
                {item.status === "yayinlandi" && item.instagramPermalink && (
                  <a
                    href={item.instagramPermalink}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonStyles({ variant: "secondary", size: "sm" })}
                  >
                    <Icon name="external-link" className="size-3.5" />
                    Instagram&apos;da aç
                  </a>
                )}
                {canDecide && item.status !== "yayinlandi" && (
                  <button
                    type="button"
                    onClick={() => reset(item.id)}
                    disabled={pending}
                    className={buttonStyles({ variant: "secondary", size: "sm" })}
                  >
                    <Icon name="undo" className="size-3.5" />
                    Kararı Geri Al
                  </button>
                )}
                {canDecide && item.status === "planlandi" && <InstagramPublish post={item} />}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </section>
  );
}
