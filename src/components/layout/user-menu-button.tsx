"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { signOut } from "@/lib/auth/actions";
import { Badge } from "@/components/ui/badge";
import { Icon } from "@/components/ui/icon";

type UserMenuButtonProps = {
  displayName: string;
  email: string;
  initials: string;
  roleLabel: string;
};

export function UserMenuButton({
  displayName,
  email,
  initials,
  roleLabel,
}: UserMenuButtonProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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
        aria-expanded={open}
        aria-label="Kullanıcı menüsü"
        className="flex items-center gap-3 rounded-lg py-1 pl-1 pr-2 hover:bg-subtle"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sand text-xs font-semibold text-ink">
          {initials}
        </span>
        <span className="hidden max-w-40 text-left leading-tight sm:block">
          <span className="block truncate text-sm font-medium text-ink">
            {displayName}
          </span>
          <span className="block truncate text-[11px] text-muted">
            {roleLabel}
          </span>
        </span>
        <Icon
          name="chevron-down"
          className="hidden size-4 text-muted sm:block"
        />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-line bg-surface">
          <div className="border-b border-line px-4 py-3">
            <p className="truncate text-sm font-medium text-ink">
              {displayName}
            </p>
            <p className="truncate text-xs text-muted">{email}</p>
            <Badge tone="accent" className="mt-2">
              {roleLabel}
            </Badge>
          </div>
          <Link
            href="/profil"
            onClick={() => setOpen(false)}
            className="flex w-full items-center gap-2 border-b border-line px-4 py-3 text-left text-sm text-ink hover:bg-subtle"
          >
            <Icon name="users" className="size-4 text-muted" />
            Profil ve şifre
          </Link>
          <form action={signOut}>
            <button
              type="submit"
              className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm text-ink hover:bg-subtle"
            >
              <Icon name="log-out" className="size-4 text-muted" />
              Çıkış yap
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
