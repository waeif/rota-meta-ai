import type { Metadata } from "next";
import Link from "next/link";
import { hasPermission } from "@/lib/auth/session";
import {
  listAuditActors,
  listAuditLog,
  parseAuditFilters,
  type AuditFilters,
} from "@/lib/audit/queries";
import {
  AUDIT_PAGE_SIZE,
  auditActionMeta,
  auditActions,
  auditEntityLabels,
  auditEntityTypes,
} from "@/lib/audit/types";
import { formatDate } from "@/lib/format";
import { AuditDetails } from "@/components/audit/audit-details";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, inputStyles } from "@/components/ui/field";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Denetim Kaydı",
};

const header = (
  <PageHeader
    eyebrow="Sistem"
    title="Denetim Kaydı"
    description="Kim, ne zaman, neyi yaptı. İçerik kararları, haber ve kaynak işlemleri, ayar ve rol değişiklikleri burada tutulur. Kayıtlar değiştirilemez ve silinemez."
    actions={<Badge tone="accent">Ana Admin ve Admin</Badge>}
  />
);

function pageHref(filters: AuditFilters, page: number) {
  const params = new URLSearchParams();
  if (filters.event) params.set("olay", filters.event);
  if (filters.actorId) params.set("kisi", filters.actorId);
  if (filters.from) params.set("baslangic", filters.from);
  if (filters.to) params.set("bitis", filters.to);
  if (page > 1) params.set("sayfa", String(page));
  const query = params.toString();
  return query ? `/denetim-kaydi?${query}` : "/denetim-kaydi";
}

export default async function AuditLogPage({
  searchParams,
}: PageProps<"/denetim-kaydi">) {
  if (!(await hasPermission("audit.view"))) {
    return (
      <div className="space-y-8">
        {header}
        <Card className="text-sm text-muted">
          Bu sayfaya yalnızca Ana Admin ve Admin erişebilir.
        </Card>
      </div>
    );
  }

  const filters = parseAuditFilters(await searchParams);
  const [result, actors] = await Promise.all([
    listAuditLog(filters),
    listAuditActors(),
  ]);
  const pageCount = Math.max(1, Math.ceil(result.total / AUDIT_PAGE_SIZE));
  const filtered = Boolean(
    filters.event || filters.actorId || filters.from || filters.to,
  );

  return (
    <div className="space-y-8">
      {header}

      <Card>
        <form
          method="get"
          action="/denetim-kaydi"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_1.2fr_1fr_1fr_auto]"
        >
          <Field label="Olay" htmlFor="audit-event">
            <select
              id="audit-event"
              name="olay"
              defaultValue={filters.event ?? ""}
              className={inputStyles}
            >
              <option value="">Tümü</option>
              {auditEntityTypes.map((type) => (
                <optgroup key={type} label={auditEntityLabels[type]}>
                  <option value={type}>
                    Tüm {auditEntityLabels[type].toLocaleLowerCase("tr-TR")}{" "}
                    olayları
                  </option>
                  {auditActions
                    .filter((action) => action.startsWith(`${type}.`))
                    .map((action) => (
                      <option key={action} value={action}>
                        {auditActionMeta[action].label}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field label="Kişi" htmlFor="audit-actor">
            <select
              id="audit-actor"
              name="kisi"
              defaultValue={filters.actorId ?? ""}
              className={inputStyles}
            >
              <option value="">Herkes</option>
              {actors.map((actor) => (
                <option key={actor.id} value={actor.id}>
                  {actor.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Başlangıç" htmlFor="audit-from">
            <input
              id="audit-from"
              type="date"
              name="baslangic"
              defaultValue={filters.from ?? ""}
              className={inputStyles}
            />
          </Field>
          <Field label="Bitiş" htmlFor="audit-to">
            <input
              id="audit-to"
              type="date"
              name="bitis"
              defaultValue={filters.to ?? ""}
              className={inputStyles}
            />
          </Field>
          <div className="flex items-end gap-2">
            <button type="submit" className={buttonStyles()}>
              Filtrele
            </button>
            {filtered && (
              <Link
                href="/denetim-kaydi"
                className={buttonStyles({ variant: "secondary" })}
              >
                Temizle
              </Link>
            )}
          </div>
        </form>
      </Card>

      {result.error === "missing" ? (
        <Card className="text-sm text-muted">
          Denetim kaydı henüz kurulmamış.{" "}
          <code>20261207000300_audit_log.sql</code> dosyasını Supabase SQL
          Editor&apos;da çalıştır.
        </Card>
      ) : result.error ? (
        <Card className="text-sm text-[#a2452f]">
          Denetim kaydı yüklenemedi. Sayfayı yenileyip tekrar dene.
        </Card>
      ) : result.entries.length === 0 ? (
        <Card className="text-sm text-muted">
          {filtered
            ? "Bu filtrelere uyan kayıt yok."
            : "Henüz kayıt yok. İlk onay, ret veya ayar değişikliği burada görünecek."}
        </Card>
      ) : (
        <Card padded={false}>
          <div className="flex items-center justify-between border-b border-line px-5 py-3 text-xs text-muted">
            <span>{result.total} kayıt</span>
            {pageCount > 1 && (
              <span>
                Sayfa {filters.page} / {pageCount}
              </span>
            )}
          </div>
          <ol className="divide-y divide-line">
            {result.entries.map((entry) => {
              const meta = auditActionMeta[entry.action];
              return (
                <li
                  key={entry.id}
                  className="grid gap-2 px-5 py-4 sm:grid-cols-[9rem_1fr]"
                >
                  <time
                    dateTime={entry.createdAt}
                    className="text-xs text-muted sm:pt-0.5"
                  >
                    {formatDate(entry.createdAt, "date")}
                    <span className="ml-1 text-ink">
                      {formatDate(entry.createdAt, "time")}
                    </span>
                  </time>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                      <span className="text-xs text-muted">
                        {entry.actorName}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm text-ink">{entry.summary}</p>
                    <AuditDetails entry={entry} />
                  </div>
                </li>
              );
            })}
          </ol>
        </Card>
      )}

      {!result.error && pageCount > 1 && (
        <nav
          aria-label="Sayfalar"
          className="flex items-center justify-between gap-3"
        >
          {filters.page > 1 ? (
            <Link
              href={pageHref(filters, filters.page - 1)}
              className={buttonStyles({ variant: "secondary" })}
            >
              Daha yeni
            </Link>
          ) : (
            <span />
          )}
          {filters.page < pageCount && (
            <Link
              href={pageHref(filters, filters.page + 1)}
              className={buttonStyles({ variant: "secondary" })}
            >
              Daha eski
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
