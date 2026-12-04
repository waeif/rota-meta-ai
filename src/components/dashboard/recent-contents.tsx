import Link from "next/link";
import { formatDate } from "@/lib/format";
import { postFormatLabels, postSourceLabels, type Post } from "@/lib/posts/types";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { PostStatusBadge } from "@/components/posts/post-status-badge";

const columns = "md:grid md:grid-cols-[minmax(0,1fr)_120px_110px] md:items-center md:gap-4";

export function RecentContents({ items, className }: { items: Post[]; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader
        title="Son İçerikler"
        description="En son hazırlanan Instagram içerikleri"
        action={
          <Link href="/onay-merkezi" className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:text-accent-strong">
            Onay Merkezi
            <Icon name="arrow-right" className="size-3.5" />
          </Link>
        }
      />

      <div className={`hidden border-b border-line pb-2 text-[11px] font-medium uppercase tracking-wider text-muted ${columns}`}>
        <span>İçerik</span>
        <span>Durum</span>
        <span className="text-right">Oluşturulma</span>
      </div>

      {items.length === 0 ? (
        <p className="pt-4 text-sm text-muted">Henüz içerik hazırlanmadı. İçerik Stüdyosu&apos;ndan ilk gönderini oluştur.</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((post) => (
          <li key={post.id} className={`py-3.5 ${columns}`}>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-ink">{post.title}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                {post.source === "ai-haber" && <Icon name="sparkles" className="size-3 text-accent" />}
                {postSourceLabels[post.source]} · {postFormatLabels[post.format]}
              </p>
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 md:contents">
              <span>
                <PostStatusBadge status={post.status} />
              </span>
              <span className="text-xs text-muted tabular-nums md:text-right">
                {formatDate(post.createdAt, "dateTime")}
              </span>
            </div>
          </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
