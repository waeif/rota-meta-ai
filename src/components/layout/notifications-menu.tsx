"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { notifications } from "@/lib/mock/user";
import { Icon } from "@/components/ui/icon";

export function NotificationsMenu() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const unreadCount = notifications.filter((item) => item.unread).length;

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

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={`Bildirimler (${unreadCount} okunmamış)`}
        aria-expanded={open}
        className="relative grid size-9 place-items-center rounded-lg border border-line bg-surface text-ink hover:bg-subtle"
      >
        <Icon name="bell" className="size-4.5" />
        {unreadCount > 0 && (
          <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-accent text-[10px] font-semibold text-white ring-2 ring-background">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-display text-base text-ink">Bildirimler</p>
            <span className="text-[11px] text-muted">{unreadCount} okunmamış</span>
          </div>
          <ul className="divide-y divide-line">
            {notifications.map((item) => (
              <li key={item.id} className="flex gap-3 px-4 py-3">
                <span
                  className={cn("mt-1.5 size-2 shrink-0 rounded-full", item.unread ? "bg-accent" : "bg-sand")}
                />
                <div className="min-w-0">
                  <p className={cn("text-sm", item.unread ? "text-ink" : "text-muted")}>{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-muted">{item.time}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
