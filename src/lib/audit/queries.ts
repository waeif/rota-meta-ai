import { createClient } from "@/lib/supabase/server";
import {
  AUDIT_PAGE_SIZE,
  isAuditAction,
  isAuditEntityType,
  type AuditAction,
  type AuditEntityType,
  type AuditEntry,
} from "./types";

export type AuditFilters = {
  /** Olay türü (`post`) ya da tek bir eylem (`post.approved`). */
  event?: AuditEntityType | AuditAction;
  actorId?: string;
  /** İstanbul saatine göre `YYYY-MM-DD`. */
  from?: string;
  to?: string;
  page: number;
};

export type AuditActor = { id: string; name: string };

export type AuditListResult = {
  entries: AuditEntry[];
  total: number;
  /** `missing`: tablo henüz kurulmamış; `failed`: diğer hatalar. */
  error: "missing" | "failed" | null;
};

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

type AuditRow = {
  id: number;
  created_at: string;
  actor_id: string | null;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  details: unknown;
};

function toEntry(row: AuditRow): AuditEntry | null {
  if (!isAuditAction(row.action) || !isAuditEntityType(row.entity_type))
    return null;
  const details =
    row.details &&
    typeof row.details === "object" &&
    !Array.isArray(row.details)
      ? (row.details as Record<string, unknown>)
      : {};
  return {
    id: row.id,
    createdAt: row.created_at,
    actorId: row.actor_id,
    actorName: row.actor_name,
    action: row.action,
    entityType: row.entity_type,
    entityId: row.entity_id,
    summary: row.summary,
    details,
  };
}

/** Ham URL parametrelerini güvenli filtrelere çevirir; geçersiz değerler yok sayılır. */
export function parseAuditFilters(
  params: Record<string, string | string[] | undefined>,
): AuditFilters {
  const one = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value : undefined;
  };
  const event = one("olay");
  const actor = one("kisi");
  const from = one("baslangic");
  const to = one("bitis");
  const page = Number.parseInt(one("sayfa") ?? "1", 10);

  return {
    event: isAuditAction(event) || isAuditEntityType(event) ? event : undefined,
    actorId: actor && UUID_PATTERN.test(actor) ? actor : undefined,
    from: from && DAY_PATTERN.test(from) ? from : undefined,
    to: to && DAY_PATTERN.test(to) ? to : undefined,
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 1000) : 1,
  };
}

function nextDay(day: string) {
  const date = new Date(`${day}T00:00:00+03:00`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString();
}

/** Oturumdaki üyenin yetkisiyle (RLS) denetim kaydını okur; yalnızca Ana Admin ve Admin kayıt görür. */
export async function listAuditLog(
  filters: AuditFilters,
): Promise<AuditListResult> {
  const supabase = await createClient();
  const offset = (filters.page - 1) * AUDIT_PAGE_SIZE;

  let query = supabase
    .from("audit_log")
    .select(
      "id, created_at, actor_id, actor_name, action, entity_type, entity_id, summary, details",
      {
        count: "exact",
      },
    )
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + AUDIT_PAGE_SIZE - 1);

  if (filters.event) {
    query = isAuditAction(filters.event)
      ? query.eq("action", filters.event)
      : query.eq("entity_type", filters.event);
  }
  if (filters.actorId) query = query.eq("actor_id", filters.actorId);
  if (filters.from)
    query = query.gte(
      "created_at",
      new Date(`${filters.from}T00:00:00+03:00`).toISOString(),
    );
  if (filters.to) query = query.lt("created_at", nextDay(filters.to));

  const { data, error, count } = await query.returns<AuditRow[]>();
  if (error) {
    // Sayfa aralık dışındaysa PostgREST 416 / PGRST103 döner; boş liste gibi davran.
    if (error.code === "PGRST103")
      return { entries: [], total: count ?? 0, error: null };
    const missing = error.code === "42P01" || error.code === "PGRST205";
    return { entries: [], total: 0, error: missing ? "missing" : "failed" };
  }

  const entries = (data ?? [])
    .map(toEntry)
    .filter((entry): entry is AuditEntry => entry !== null);
  return { entries, total: count ?? entries.length, error: null };
}

/** Kişi filtresi için üye listesi (pasif üyeler dahil; eski kayıtlarda görünebilirler). */
export async function listAuditActors(): Promise<AuditActor[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email")
    .order("full_name", { ascending: true })
    .returns<{ id: string; full_name: string; email: string }[]>();
  if (error || !data) return [];
  return data.map((row) => ({ id: row.id, name: row.full_name || row.email }));
}
