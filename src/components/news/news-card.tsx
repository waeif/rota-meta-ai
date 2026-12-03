import Link from "next/link";
import { formatDate } from "@/lib/format";
import { newsCategoryLabels, type NewsItem } from "@/lib/mock/news";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

type NewsCardProps = {
  item: NewsItem;
  canCreate: boolean;
};

export function NewsCard({ item, canCreate }: NewsCardProps) {
  return (
    <article className="flex flex-col rounded-xl border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3 text-[11px]">
        <span className="font-medium uppercase tracking-[0.14em] text-accent">
          {newsCategoryLabels[item.category]}
        </span>
        <time dateTime={item.publishedAt} className="text-muted">
          {formatDate(item.publishedAt, "dateTime")}
        </time>
      </div>

      <h2 className="mt-3 font-display text-xl font-medium leading-snug text-ink">{item.title}</h2>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{item.summary}</p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <a
          href={item.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-ink hover:text-accent"
        >
          <span className="truncate">{item.source}</span>
          <Icon name="external-link" className="size-3.5 shrink-0" />
          <span className="sr-only">(yeni sekmede açılır)</span>
        </a>
        {canCreate && (
          <Link
            href={`/icerik-studyosu?haber=${item.id}`}
            className={buttonStyles({ variant: "secondary", size: "sm" })}
          >
            <Icon name="sparkles" className="size-3.5 text-accent" />
            AI ile İçerik Oluştur
          </Link>
        )}
      </div>
    </article>
  );
}
