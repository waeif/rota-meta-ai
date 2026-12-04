"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { dayKey, formatDate } from "@/lib/format";
import { postFormatLabels, postSourceLabels, postStatusMeta, type Post, type PostStatus } from "@/lib/posts/types";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { toneDotClasses } from "@/components/ui/tone";
import { PostStatusBadge } from "@/components/posts/post-status-badge";

const CALENDAR_STATUSES: PostStatus[] = ["planlandi", "yayinlandi", "onay-bekliyor"];
const WEEKDAYS = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];

const monthFormatter = new Intl.DateTimeFormat("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" });

type Filter = PostStatus | "tumu";

type ScheduledPost = Post & { publishAt: string };

function monthCells(year: number, month: number) {
  const firstWeekday = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (number | null)[] = Array.from({ length: firstWeekday }, () => null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(day);
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

function toKey(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

type PublishingCalendarProps = {
  posts: Post[];
  initialYear: number;
  /** 0 = Ocak */
  initialMonth: number;
};

export function PublishingCalendar({ posts, initialYear, initialMonth }: PublishingCalendarProps) {
  const [view, setView] = useState({ year: initialYear, month: initialMonth });
  const [filter, setFilter] = useState<Filter>("tumu");

  const monthPrefix = toKey(view.year, view.month, 1).slice(0, 7);
  const monthPosts = posts
    .filter(
      (post) =>
        CALENDAR_STATUSES.includes(post.status) && post.publishAt !== null && dayKey(post.publishAt).startsWith(monthPrefix),
    )
    .sort((a, b) => (a.publishAt ?? "").localeCompare(b.publishAt ?? ""));
  const visible = filter === "tumu" ? monthPosts : monthPosts.filter((post) => post.status === filter);

  const byDay = new Map<string, ScheduledPost[]>();
  for (const post of visible) {
    if (!post.publishAt) continue;
    const key = dayKey(post.publishAt);
    byDay.set(key, [...(byDay.get(key) ?? []), { ...post, publishAt: post.publishAt }]);
  }

  function shiftMonth(delta: number) {
    const date = new Date(Date.UTC(view.year, view.month + delta, 1));
    setView({ year: date.getUTCFullYear(), month: date.getUTCMonth() });
  }

  const filters: { id: Filter; label: string; count: number }[] = [
    { id: "tumu", label: "Tümü", count: monthPosts.length },
    ...CALENDAR_STATUSES.map((status) => ({
      id: status,
      label: postStatusMeta[status].label,
      count: monthPosts.filter((post) => post.status === status).length,
    })),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Önceki ay"
            className="grid size-9 place-items-center rounded-lg border border-line bg-surface text-ink hover:bg-subtle"
          >
            <Icon name="chevron-left" className="size-4" />
          </button>
          <h2 className="min-w-40 text-center font-display text-2xl capitalize text-ink">
            {monthFormatter.format(new Date(Date.UTC(view.year, view.month, 1)))}
          </h2>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Sonraki ay"
            className="grid size-9 place-items-center rounded-lg border border-line bg-surface text-ink hover:bg-subtle"
          >
            <Icon name="chevron-right" className="size-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {filters.map((option) => {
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
                {option.id !== "tumu" && (
                  <span className={cn("size-1.5 rounded-full", toneDotClasses[postStatusMeta[option.id].tone])} />
                )}
                {option.label}
                <span className={cn("tabular-nums", active ? "text-white/80" : "text-muted")}>{option.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <Card padded={false} className="hidden overflow-hidden md:block">
        <div className="grid grid-cols-7 border-b border-line bg-background text-[11px] font-medium uppercase tracking-wider text-muted">
          {WEEKDAYS.map((weekday) => (
            <div key={weekday} className="px-3 py-2">
              {weekday}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {monthCells(view.year, view.month).map((day, index) => {
            const dayPosts = day ? (byDay.get(toKey(view.year, view.month, day)) ?? []) : [];
            return (
              <div
                key={index}
                className={cn(
                  "min-h-28 border-b border-r border-line p-2 [&:nth-child(7n)]:border-r-0",
                  !day && "bg-background/60",
                )}
              >
                {day && <p className="text-xs font-medium text-muted tabular-nums">{day}</p>}
                <ul className="mt-1 space-y-1">
                  {dayPosts.slice(0, 3).map((post) => (
                    <li
                      key={post.id}
                      title={`${formatDate(post.publishAt, "time")} · ${post.title}`}
                      className="flex items-center gap-1.5 rounded bg-subtle px-1.5 py-1 text-[11px] text-ink"
                    >
                      <span
                        className={cn("size-1.5 shrink-0 rounded-full", toneDotClasses[postStatusMeta[post.status].tone])}
                      />
                      <span className="shrink-0 tabular-nums text-muted">{formatDate(post.publishAt, "time")}</span>
                      <span className="truncate">{post.title}</span>
                    </li>
                  ))}
                  {dayPosts.length > 3 && <li className="px-1.5 text-[11px] text-muted">+{dayPosts.length - 3} daha</li>}
                </ul>
              </div>
            );
          })}
        </div>
      </Card>

      <section aria-label="Aylık yayın listesi">
        <h3 className="mb-3 text-[11px] font-medium uppercase tracking-[0.16em] text-muted">Ay içindeki yayınlar</h3>
        {byDay.size === 0 ? (
          <Card className="text-center text-sm text-muted">Bu ay için seçili durumda gönderi bulunmuyor.</Card>
        ) : (
          <Card padded={false} className="divide-y divide-line">
            {[...byDay.entries()].map(([key, dayPosts]) => (
              <div key={key} className="px-5 py-4 sm:px-6">
                <p className="font-display text-lg capitalize text-ink">{formatDate(dayPosts[0].publishAt, "weekdayLong")}</p>
                <ul className="mt-2 space-y-2">
                  {dayPosts.map((post) => (
                    <li key={post.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
                      <span className="inline-flex w-14 items-center gap-1 text-xs font-medium text-ink tabular-nums">
                        <Icon name="clock" className="size-3.5 text-muted" />
                        {formatDate(post.publishAt, "time")}
                      </span>
                      <span className="min-w-0 flex-1 basis-48 truncate text-ink">{post.title}</span>
                      <span className="text-xs text-muted">
                        {postFormatLabels[post.format]} · {postSourceLabels[post.source]}
                      </span>
                      <PostStatusBadge status={post.status} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}
