"use client";

import { useMemo, useState } from "react";
import { cn } from "@/lib/cn";
import { RECOMMENDED_SCORE } from "@/lib/news/ai-topics";
import { newsCategoryLabels, type NewsCategory } from "@/lib/news/categories";
import type { NewsItem } from "@/lib/news/types";
import { NewsCard } from "./news-card";

type Filter = NewsCategory | "tumu" | "onerilen";
type Sort = "yeni" | "puan";

function isRecommended(item: NewsItem, threshold: number) {
  return !item.duplicateOf && item.ai?.relevant === true && item.ai.score >= threshold;
}

function matches(item: NewsItem, filter: Filter, threshold: number) {
  if (filter === "tumu") return true;
  if (filter === "onerilen") return isRecommended(item, threshold);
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
  /** Ayarlar'daki öneri eşiği. */
  recommendedScore?: number;
};

export function NewsList({ items, canCreate, canDismiss, recommendedScore = RECOMMENDED_SCORE }: NewsListProps) {
  const [filter, setFilter] = useState<Filter>("tumu");
  const [sort, setSort] = useState<Sort>("yeni");
  const [showDuplicates, setShowDuplicates] = useState(false);
  const hasScores = items.some((item) => item.ai);

  // Asıl haber → aynı olayı veren diğer kaynaklar. Asıl haber listede yoksa tekrar gizlenmez.
  const { duplicatesOf, titles } = useMemo(() => {
    const byId = new Map(items.map((item) => [item.id, item]));
    const groups = new Map<string, NewsItem[]>();
    for (const item of items) {
      if (!item.duplicateOf || !byId.has(item.duplicateOf)) continue;
      groups.set(item.duplicateOf, [...(groups.get(item.duplicateOf) ?? []), item]);
    }
    return { duplicatesOf: groups, titles: new Map(items.map((item) => [item.id, item.title])) };
  }, [items]);
  const isHiddenDuplicate = (item: NewsItem) => Boolean(item.duplicateOf && titles.has(item.duplicateOf));
  const hiddenCount = items.filter(isHiddenDuplicate).length;
  const pool = showDuplicates ? items : items.filter((item) => !isHiddenDuplicate(item));
  const filtered = pool.filter((item) => matches(item, filter, recommendedScore));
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
            const count = pool.filter((item) => matches(item, option.id, recommendedScore)).length;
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

      {(hasScores || hiddenCount > 0) && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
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
          {hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setShowDuplicates((value) => !value)}
              aria-pressed={showDuplicates}
              className={cn(
                "ml-auto rounded-md px-2 py-1 font-medium",
                showDuplicates ? "bg-subtle text-ink" : "hover:bg-subtle hover:text-ink",
              )}
            >
              {showDuplicates ? "Tekrarları gizle" : `Tekrarları göster (${hiddenCount})`}
            </button>
          )}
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
            <NewsCard
              key={item.id}
              item={item}
              canCreate={canCreate}
              canDismiss={canDismiss}
              recommendedScore={recommendedScore}
              alsoReportedBy={(duplicatesOf.get(item.id) ?? []).map((duplicate) => duplicate.source)}
              duplicateOfTitle={item.duplicateOf ? titles.get(item.duplicateOf) : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}
