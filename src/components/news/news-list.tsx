"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { RECOMMENDED_SCORE } from "@/lib/news/ai-topics";
import { newsCategoryLabels, type NewsCategory } from "@/lib/news/categories";
import type { NewsItem } from "@/lib/news/types";
import { NewsCard } from "./news-card";

type Filter = NewsCategory | "tumu" | "onerilen";
type Sort = "yeni" | "puan";

function isRecommended(item: NewsItem) {
  return item.ai?.relevant === true && item.ai.score >= RECOMMENDED_SCORE;
}

function matches(item: NewsItem, filter: Filter) {
  if (filter === "tumu") return true;
  if (filter === "onerilen") return isRecommended(item);
  return item.category === filter;
}

const filters: { id: Filter; label: string }[] = [
  { id: "tumu", label: "Tümü" },
  { id: "onerilen", label: "AI önerileri" },
  ...(Object.entries(newsCategoryLabels) as [NewsCategory, string][]).map(([id, label]) => ({ id, label })),
];

type NewsListProps = {
  items: NewsItem[];
  canCreate: boolean;
  canDismiss: boolean;
};

export function NewsList({ items, canCreate, canDismiss }: NewsListProps) {
  const [filter, setFilter] = useState<Filter>("tumu");
  const [sort, setSort] = useState<Sort>("yeni");
  const hasScores = items.some((item) => item.ai);
  const filtered = items.filter((item) => matches(item, filter));
  const visible =
    sort === "puan"
      ? [...filtered].sort((a, b) => (b.ai?.score ?? 0) - (a.ai?.score ?? 0))
      : filtered;

  return (
    <div className="space-y-6">
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          {filters.map((option) => {
            if (option.id === "onerilen" && !hasScores) return null;
            const count = items.filter((item) => matches(item, option.id)).length;
            const active = filter === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => setFilter(option.id)}
                aria-pressed={active}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-medium",
                  active
                    ? "border-accent bg-accent text-white"
                    : "border-line bg-surface text-ink hover:bg-subtle",
                )}
              >
                {option.label}
                <span className={cn("tabular-nums", active ? "text-white/80" : "text-muted")}>{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {hasScores && (
        <div className="flex items-center gap-2 text-xs text-muted">
          <span>Sırala:</span>
          {(
            [
              { id: "yeni", label: "En yeni" },
              { id: "puan", label: "AI puanı" },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setSort(option.id)}
              aria-pressed={sort === option.id}
              className={cn(
                "rounded-md px-2 py-1 font-medium",
                sort === option.id ? "bg-subtle text-ink" : "hover:bg-subtle hover:text-ink",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-muted">
          {items.length === 0
            ? "Haber merkezi henüz boş. Haberler kaynaklardan otomatik olarak çekilir; birkaç dakika sonra tekrar bak."
            : filter === "onerilen"
              ? "Henüz yapay zekânın önerdiği haber yok. Haberler puanlandıkça burada görünür."
              : "Bu kategoride haber yok."}
        </p>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((item) => (
            <NewsCard key={item.id} item={item} canCreate={canCreate} canDismiss={canDismiss} />
          ))}
        </div>
      )}
    </div>
  );
}
