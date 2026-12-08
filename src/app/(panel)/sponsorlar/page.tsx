import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isHiddenRoute } from "@/lib/navigation";
import { sponsorStatusMeta, sponsorTierLabels, sponsors } from "@/lib/mock/club";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Sponsorlar",
};

export default function SponsorsPage() {
  if (isHiddenRoute("/sponsorlar")) notFound();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Kulüp"
        title="Sponsorlar"
        description="Kulübü destekleyen kurumları, sponsorluk seviyelerini ve görüşme durumlarını takip et."
      />

      <ul className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {sponsors.map((sponsor) => {
          const status = sponsorStatusMeta[sponsor.status];
          return (
            <li key={sponsor.id} className="flex flex-col rounded-xl border border-line bg-surface p-5 sm:p-6">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-accent">
                {sponsorTierLabels[sponsor.tier]}
              </p>
              <h2 className="mt-2 font-display text-2xl leading-tight text-ink">{sponsor.name}</h2>
              <p className="mt-1 text-xs text-muted">{sponsor.sector}</p>

              <dl className="mt-5 flex-1 space-y-3 border-t border-line pt-4 text-sm">
                <div>
                  <dt className="text-xs text-muted">Katkı</dt>
                  <dd className="mt-0.5 text-ink">{sponsor.contribution}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted">İletişim kişisi</dt>
                  <dd className="mt-0.5 text-ink">{sponsor.contact}</dd>
                </div>
              </dl>

              <div className="mt-5">
                <Badge tone={status.tone}>{status.label}</Badge>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
