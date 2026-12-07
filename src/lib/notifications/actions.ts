"use server";

import { getMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import {
  isNotificationKind,
  NOTIFICATION_LIST_LIMIT,
  type NotificationFeed,
  type NotificationItem,
} from "./types";

type NotificationRow = {
  id: number;
  kind: string;
  title: string;
  body: string;
  link: string | null;
  actor_name: string | null;
  created_at: string;
  read_at: string | null;
};

const EMPTY: NotificationFeed = { items: [], unread: 0, ready: false };

/** Oturumdaki üyenin son bildirimlerini ve okunmamış sayısını döner (RLS: yalnızca kendi bildirimleri). */
export async function getMyNotifications(): Promise<NotificationFeed> {
  const member = await getMember();
  if (!member?.isActive) return EMPTY;

  const supabase = await createClient();
  const [list, unread] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, kind, title, body, link, actor_name, created_at, read_at")
      .order("created_at", { ascending: false })
      .limit(NOTIFICATION_LIST_LIMIT)
      .returns<NotificationRow[]>(),
    supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .is("read_at", null),
  ]);
  if (list.error || unread.error) return EMPTY;

  const items = (list.data ?? []).flatMap((row): NotificationItem[] =>
    isNotificationKind(row.kind)
      ? [
          {
            id: row.id,
            kind: row.kind,
            title: row.title,
            body: row.body,
            // Yalnızca site içi göreli bağlantılar.
            link:
              row.link && row.link.startsWith("/") && !row.link.startsWith("//")
                ? row.link
                : null,
            actorName: row.actor_name,
            createdAt: row.created_at,
            read: row.read_at !== null,
          },
        ]
      : [],
  );
  return { items, unread: unread.count ?? 0, ready: true };
}

/** Verilen bildirimleri ya da tümünü okundu işaretler. */
export async function markNotificationsRead(
  ids: number[] | "all",
): Promise<{ ok: boolean }> {
  const member = await getMember();
  if (!member?.isActive) return { ok: false };

  const supabase = await createClient();
  let query = supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null);
  if (ids !== "all") {
    const safe = ids
      .filter((id) => Number.isSafeInteger(id) && id > 0)
      .slice(0, 100);
    if (safe.length === 0) return { ok: true };
    query = query.in("id", safe);
  }
  const { error } = await query;
  return { ok: !error };
}
