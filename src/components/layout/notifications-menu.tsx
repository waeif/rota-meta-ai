"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/format";
import {
  getMyNotifications,
  markNotificationsRead,
} from "@/lib/notifications/actions";
import {
  notificationIcons,
  type NotificationFeed,
  type NotificationItem,
} from "@/lib/notifications/types";
import { Icon } from "@/components/ui/icon";

const POLL_MS = 60_000;

export function NotificationsMenu() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [feed, setFeed] = useState<NotificationFeed | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    try {
      setFeed(await getMyNotifications());
    } catch {
      // Ağ hatasında son liste kalır; bir sonraki turda yeniden denenir.
    }
  }, []);

  // İlk yükleme, sekme görünürken dakikada bir yenileme ve sekmeye dönünce yenileme.
  useEffect(() => {
    const initial = window.setTimeout(load, 0);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(initial);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function toggle() {
    if (!open) void load();
    setOpen(!open);
  }

  function markLocal(ids: number[] | "all") {
    setFeed((current) => {
      if (!current) return current;
      const items = current.items.map((item) =>
        ids === "all" || ids.includes(item.id) ? { ...item, read: true } : item,
      );
      const newlyRead = current.items.filter(
        (item) => !item.read && (ids === "all" || ids.includes(item.id)),
      ).length;
      return {
        ...current,
        items,
        unread: ids === "all" ? 0 : Math.max(0, current.unread - newlyRead),
      };
    });
  }

  function openItem(item: NotificationItem) {
    if (!item.read) {
      markLocal([item.id]);
      void markNotificationsRead([item.id]);
    }
    setOpen(false);
    if (item.link) router.push(item.link);
  }

  function markAll() {
    markLocal("all");
    void markNotificationsRead("all");
  }

  const unread = feed?.unread ?? 0;
  const items = feed?.items ?? [];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label={`Bildirimler (${unread} okunmamış)`}
        aria-expanded={open}
        className="relative grid size-9 place-items-center rounded-lg border border-line bg-surface text-ink hover:bg-subtle"
      >
        <Icon name="bell" className="size-4.5" />
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-semibold text-white ring-2 ring-background">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="font-display text-base text-ink">Bildirimler</p>
            {unread > 0 ? (
              <button
                type="button"
                onClick={markAll}
                className="text-[11px] font-medium text-accent hover:underline"
              >
                Tümünü okundu say
              </button>
            ) : (
              <span className="text-[11px] text-muted">Okunmamış yok</span>
            )}
          </div>

          {feed === null ? (
            <p className="px-4 py-6 text-center text-sm text-muted">
              Yükleniyor…
            </p>
          ) : !feed.ready ? (
            <p className="px-4 py-6 text-center text-sm text-muted">
              Bildirimler henüz kurulmamış.
            </p>
          ) : items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-muted">
              Henüz bildirim yok.
            </p>
          ) : (
            <ul className="max-h-[26rem] divide-y divide-line overflow-y-auto">
              {items.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => openItem(item)}
                    className="flex w-full gap-3 px-4 py-3 text-left hover:bg-subtle"
                  >
                    <span
                      className={cn(
                        "mt-0.5 grid size-7 shrink-0 place-items-center rounded-full",
                        item.read
                          ? "bg-subtle text-muted"
                          : "bg-accent/10 text-accent",
                      )}
                    >
                      <Icon
                        name={notificationIcons[item.kind]}
                        className="size-3.5"
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          "block text-sm",
                          item.read ? "text-muted" : "font-medium text-ink",
                        )}
                      >
                        {item.title}
                      </span>
                      {item.body && (
                        <span className="mt-0.5 line-clamp-2 block text-xs text-muted">
                          {item.body}
                        </span>
                      )}
                      <span className="mt-1 block text-[11px] text-muted">
                        {formatRelative(item.createdAt)}
                        {item.actorName ? ` · ${item.actorName}` : ""}
                      </span>
                    </span>
                    {!item.read && (
                      <span
                        className="mt-2 size-2 shrink-0 rounded-full bg-accent"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
