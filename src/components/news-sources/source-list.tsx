import { formatDate } from "@/lib/format";
import { newsCategoryLabels } from "@/lib/news/categories";
import type { NewsSource } from "@/lib/news/sources";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { SourceRowActions } from "./source-row-actions";

export function SourceList({ sources }: { sources: NewsSource[] }) {
  const activeCount = sources.filter((source) => source.isActive).length;

  return (
    <Card padded={false}>
      <CardHeader
        title="Kaynaklar"
        description={`${sources.length} kaynak · ${activeCount} aktif`}
        className="mb-0 border-b border-line p-5 sm:p-6"
      />

      {sources.length === 0 ? (
        <p className="p-6 text-center text-sm text-muted">Henüz kaynak eklenmedi.</p>
      ) : (
        <ul className="divide-y divide-line">
          {sources.map((source) => (
            <li key={source.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between sm:px-6">
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-medium text-ink">{source.name}</h3>
                  <Badge tone="accent">{newsCategoryLabels[source.category]}</Badge>
                  <Badge tone={source.isActive ? "success" : "neutral"}>
                    {source.isActive ? "Aktif" : "Durduruldu"}
                  </Badge>
                </div>
                <a
                  href={source.siteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-ink hover:text-accent"
                >
                  {source.siteUrl.replace(/^https?:\/\//, "")}
                  <Icon name="external-link" className="size-3" />
                </a>
                <p className="break-all text-xs text-muted">RSS: {source.feedUrl}</p>
                <p className="text-xs text-muted">
                  {source.lastFetchedAt
                    ? `Son çekilme: ${formatDate(source.lastFetchedAt, "dateTime")}`
                    : "Henüz haber çekilmedi"}
                </p>
                {source.lastError && <p className="text-xs text-[#a2452f]">Son hata: {source.lastError}</p>}
              </div>
              <SourceRowActions id={source.id} name={source.name} isActive={source.isActive} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
