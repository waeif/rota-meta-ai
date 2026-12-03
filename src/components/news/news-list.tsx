"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { newsCategoryLabels, type NewsCategory } from "@/lib/news/categories";
import type { NewsItem } from "@/lib/news/types";
import { NewsCard } from "./news-card";

type Filter = NewsCategory | "tumu";

const filters: { id: Filter; label: string }[] = [
  { id: "tumu", label: "Tümü" },
  ...(Object.entries(newsCategoryLabels) as [NewsCategory, string][]).map(([id, label]) => ({ id, label })),
];

type NewsListProps = {
  items: NewsItem[];
  canCreate: boolean;
  canDismiss: boolean;
};

export function NewsList({ items, canCreate, canDismiss }: NewsListProps) {
  const [filter, setFilter] = useState<Filter>("tumu");
  const visible = filter === "tumu" ? items : items.filter((item) => item.category === filter);

  return (
    <div className="space-y-6">
      <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          {filters.map((option) => {
            const count =
              option.id === "tumu" ? items.length : items.filter((item) => item.category === option.id).length;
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

      {visible.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-muted">
          {items.length === 0
            ? "Haber merkezi henüz boş. Haberler kaynaklardan otomatik olarak çekilir; birkaç dakika sonra tekrar bak."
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
