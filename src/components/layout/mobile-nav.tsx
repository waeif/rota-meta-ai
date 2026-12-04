"use client";

import { useEffect, useState } from "react";
import type { Role } from "@/lib/auth/roles";
import { Icon } from "@/components/ui/icon";
import { ClubCard } from "./club-card";
import { Logo } from "./logo";
import { SidebarNav } from "./sidebar-nav";

export function MobileNav({ role, pendingCount }: { role?: Role; pendingCount?: number }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Menüyü aç"
        aria-expanded={open}
        className="grid size-9 place-items-center rounded-lg text-ink hover:bg-subtle lg:hidden"
      >
        <Icon name="menu" />
      </button>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Ana menü">
          <div className="absolute inset-0 bg-ink/30" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col border-r border-line bg-surface">
            <div className="flex h-16 shrink-0 items-center justify-between px-5">
              <Logo />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Menüyü kapat"
                className="grid size-8 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink"
              >
                <Icon name="x" className="size-4.5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4">
              <SidebarNav role={role} pendingCount={pendingCount} onNavigate={() => setOpen(false)} />
            </div>
            <div className="shrink-0 px-3 pb-5">
              <ClubCard />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
