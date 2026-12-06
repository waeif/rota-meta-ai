import Link from "next/link";
import { formatDate } from "@/lib/format";
import { aiTopicLabels, RECOMMENDED_SCORE } from "@/lib/news/ai-topics";
import { newsCategoryLabels } from "@/lib/news/categories";
import type { NewsItem } from "@/lib/news/types";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import type { Tone } from "@/components/ui/tone";
import { Icon } from "@/components/ui/icon";
import { DismissNewsButton } from "./dismiss-news-button";

type NewsCardProps = {
  item: NewsItem;
  canCreate: boolean;
  canDismiss: boolean;
  /** Aynı olayı veren diğer kaynakların adları. */
  alsoReportedBy?: string[];
  /** Bu haber bir tekrarsa, asıl haberin başlığı. */
  duplicateOfTitle?: string;
  recommendedScore?: number;
};

function scoreTone(score: number, relevant: boolean, threshold: number): Tone {
  if (relevant && score >= threshold) return "success";
  if (score >= 5) return "warning";
  return "neutral";
}

export function NewsCard({
  item,
  canCreate,
  canDismiss,
  alsoReportedBy = [],
  duplicateOfTitle,
  recommendedScore = RECOMMENDED_SCORE,
}: NewsCardProps) {
  const ai = item.ai ?? null;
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

      {duplicateOfTitle && (
        <p className="mt-3 rounded-md bg-subtle px-2 py-1.5 text-xs text-muted">
          Aynı olay: <span className="text-ink">{duplicateOfTitle}</span>
        </p>
      )}

      <h2 className="mt-3 font-display text-xl font-medium leading-snug text-ink">{item.title}</h2>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{item.summary}</p>

      {ai && (
        <div className="mt-4 rounded-lg border border-line bg-subtle/60 px-3 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={scoreTone(ai.score, ai.relevant, recommendedScore)}>
              <Icon name="sparkles" className="size-3" />
              AI puanı {ai.score}/10
            </Badge>
            <Badge>{aiTopicLabels[ai.topic]}</Badge>
            {ai.relevant && ai.score >= recommendedScore && !duplicateOfTitle && <Badge tone="accent">Önerilen</Badge>}
            {duplicateOfTitle && <Badge tone="warning">Tekrar</Badge>}
          </div>
          {ai.reason && <p className="mt-1.5 text-xs leading-relaxed text-muted">{ai.reason}</p>}
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <a
          href={item.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-w-0 items-center gap-1.5 text-xs font-medium text-ink hover:text-accent"
        >
          <span className="truncate">{item.source}</span>
          {alsoReportedBy.length > 0 && (
            <span
              className="shrink-0 font-normal text-muted"
              title={`Aynı haberi verenler: ${Array.from(new Set(alsoReportedBy)).join(", ")}`}
            >
              +{alsoReportedBy.length} kaynak
            </span>
          )}
          <Icon name="external-link" className="size-3.5 shrink-0" />
          <span className="sr-only">(yeni sekmede açılır)</span>
        </a>
        <div className="flex flex-wrap items-center gap-1">
          {canDismiss && <DismissNewsButton id={item.id} title={item.title} />}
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
      </div>
    </article>
  );
}
