import Link from "next/link";
import { formatDate } from "@/lib/format";
import { postFormatLabels, type Post } from "@/lib/posts/types";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";

export function UpcomingPublications({ items, className }: { items: Post[]; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader
        title="Yaklaşan Yayınlar"
        description="Onaylanmış ve planlanmış gönderiler"
        action={
          <Link href="/yayin-takvimi" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent-strong">
            Takvim
            <Icon name="arrow-right" className="size-3.5" />
          </Link>
        }
      />

      {items.length === 0 ? (
        <p className="text-sm text-muted">Planlanmış yayın bulunmuyor.</p>
      ) : (
        <ul className="space-y-4">
          {items.map((post) => (
            <li key={post.id} className="flex gap-4">
              <div className="flex w-12 shrink-0 flex-col items-center justify-center rounded-lg border border-line py-1.5">
                <span className="font-display text-xl leading-none text-ink">
                  {post.publishAt ? formatDate(post.publishAt, "day") : "—"}
                </span>
                <span className="mt-1 text-[10px] font-medium uppercase text-accent">
                  {post.publishAt ? formatDate(post.publishAt, "monthShort") : ""}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{post.title}</p>
                <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                  <Icon name="clock" className="size-3" />
                  {post.publishAt ? formatDate(post.publishAt, "time") : "Tarih yok"} · {postFormatLabels[post.format]}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
