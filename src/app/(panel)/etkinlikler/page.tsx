import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isHiddenRoute } from "@/lib/navigation";
import { formatDate } from "@/lib/format";
import { eventStatusMeta, events } from "@/lib/mock/club";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Etkinlikler",
};

export default function EventsPage() {
  if (isHiddenRoute("/etkinlikler")) notFound();
  const sorted = [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Kulüp"
        title="Etkinlikler"
        description="Kulüp etkinliklerinin tarihlerini, konuşmacılarını ve kayıt durumlarını takip et."
      />

      <Card padded={false} className="divide-y divide-line">
        {sorted.map((event) => {
          const status = eventStatusMeta[event.status];
          const fill = Math.round((event.registered / event.capacity) * 100);
          return (
            <article key={event.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:p-6">
              <div className="flex w-16 shrink-0 flex-col items-center justify-center self-start rounded-lg border border-line py-2">
                <span className="font-display text-2xl leading-none text-ink">{formatDate(event.startsAt, "day")}</span>
                <span className="mt-1 text-[11px] font-medium uppercase text-accent">
                  {formatDate(event.startsAt, "monthShort")}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl text-ink">{event.title}</h2>
                  <Badge tone={status.tone}>{status.label}</Badge>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-muted">{event.description}</p>
                <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Icon name="clock" className="size-3.5" />
                    {formatDate(event.startsAt, "time")}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Icon name="map-pin" className="size-3.5" />
                    {event.location}
                  </span>
                  {event.speaker && (
                    <span className="inline-flex items-center gap-1.5">
                      <Icon name="mic" className="size-3.5" />
                      {event.speaker}
                    </span>
                  )}
                </p>
              </div>

              <div className="w-full shrink-0 sm:w-44">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 text-muted">
                    <Icon name="users" className="size-3.5" />
                    Kayıt
                  </span>
                  <span className="font-medium text-ink tabular-nums">
                    {event.registered}/{event.capacity}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-subtle">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${fill}%` }} />
                </div>
              </div>
            </article>
          );
        })}
      </Card>
    </div>
  );
}
