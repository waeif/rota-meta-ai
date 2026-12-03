import Link from "next/link";
import { formatDate } from "@/lib/format";
import { newsCategoryLabels } from "@/lib/news/categories";
import type { NewsItem } from "@/lib/news/types";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";

export function LatestNews({ items }: { items: NewsItem[] }) {
  return (
    <Card>
      <CardHeader
        title="Gündemdeki Haberler"
        description="İçerik fikri için son toplanan teknoloji haberleri"
        action={
          <Link href="/haberler" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent-strong">
            Tüm haberler
            <Icon name="arrow-right" className="size-3.5" />
          </Link>
        }
      />
      {items.length === 0 && <p className="text-sm text-muted">Haber merkezi henüz boş.</p>}
      <ul className="grid gap-6 md:grid-cols-3 md:gap-0 md:divide-x md:divide-line">
        {items.map((item) => (
          <li key={item.id} className="md:px-6 md:first:pl-0 md:last:pr-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-accent">
              {newsCategoryLabels[item.category]}
            </p>
            <a
              href={item.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 block font-display text-lg leading-snug text-ink hover:text-accent"
            >
              {item.title}
            </a>
            <p className="mt-2 text-xs text-muted">
              {item.source} · {formatDate(item.publishedAt, "dateTime")}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
