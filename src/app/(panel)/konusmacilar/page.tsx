import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isHiddenRoute } from "@/lib/navigation";
import { speakerStatusMeta, speakers } from "@/lib/mock/club";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Konuşmacılar",
};

export default function SpeakersPage() {
  if (isHiddenRoute("/konusmacilar")) notFound();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Kulüp"
        title="Konuşmacılar"
        description="Etkinliklere davet edilen ve katılımı kesinleşen konuşmacıları takip et."
      />

      <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {speakers.map((speaker) => {
          const status = speakerStatusMeta[speaker.status];
          return (
            <li key={speaker.id} className="flex flex-col rounded-xl border border-line bg-surface p-5 sm:p-6">
              <div className="flex items-start gap-4">
                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-subtle font-display text-lg text-accent">
                  {speaker.initials}
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-xl leading-tight text-ink">{speaker.name}</h2>
                  <p className="mt-1 text-xs text-muted">
                    {speaker.title} · {speaker.company}
                  </p>
                </div>
              </div>

              <dl className="mt-5 flex-1 space-y-3 border-t border-line pt-4 text-sm">
                <div>
                  <dt className="text-xs text-muted">Konu</dt>
                  <dd className="mt-0.5 text-ink">{speaker.topic}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">Etkinlik</dt>
                  <dd className="mt-0.5 text-ink">{speaker.event ?? "Henüz atanmadı"}</dd>
                </div>
              </dl>

              <div className="mt-5 flex items-center justify-between gap-3">
                <Badge tone={status.tone}>{status.label}</Badge>
                <a
                  href={`mailto:${speaker.email}`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-ink hover:text-accent"
                >
                  <Icon name="mail" className="size-3.5" />
                  E-posta
                </a>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
