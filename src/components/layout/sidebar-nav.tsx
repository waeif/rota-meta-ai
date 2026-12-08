"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import type { Role } from "@/lib/auth/roles";
import { navigationFor } from "@/lib/navigation";

function isActive(href: string, pathname: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

type SidebarNavProps = {
  role?: Role;
  pendingCount?: number;
  onNavigate?: () => void;
};

/**
 * Menü bir rota haritası: kesikli çizgi boyunca duraklar. Bulunulan sayfa dolu, halkalı duraktır.
 * Koyu "route-panel" zemininde kullanılır (masaüstü yan menü ve mobil çekmece).
 */
export function SidebarNav({ role, pendingCount = 0, onNavigate }: SidebarNavProps) {
  const pathname = usePathname();
  const items = navigationFor(role);

  return (
    <nav aria-label="Ana menü">
      <ol className="relative">
        {/* Rota çizgisi: ilk duraktan son durağa. */}
        <span
          aria-hidden="true"
          className="absolute bottom-5 left-[18.5px] top-5 border-l-[1.5px] border-dashed border-[#B39C88]"
        />
        {items.map((item) => {
          const active = isActive(item.href, pathname);
          return (
            <li key={item.href} className="relative">
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex items-center gap-3.5 rounded-lg py-2 pl-3 pr-3 text-sm outline-none transition-colors",
                  "focus-visible:ring-2 focus-visible:ring-[#D9C7B5]",
                  active ? "bg-white/[0.07] text-[#F7F4EF]" : "text-[#C9B8A6] hover:text-[#F7F4EF]",
                )}
              >
                <span aria-hidden="true" className="relative grid size-4 shrink-0 place-items-center">
                  {active && <span className="absolute inset-0 rounded-full bg-[#D9C7B5]/25" />}
                  <span
                    className={cn(
                      "relative rounded-full border",
                      active
                        ? "size-2.5 border-[#F7F4EF] bg-[#F7F4EF]"
                        : "size-2.5 border-[1.5px] border-[#B39C88] bg-[#4B382D] group-hover:border-[#E9DCCD]",
                    )}
                  />
                </span>
                <span className={cn("truncate", active && "font-medium")}>{item.label}</span>
                {item.showPendingCount && pendingCount > 0 && (
                  <span className="ml-auto rounded-full bg-[#D9C7B5] px-1.5 text-[11px] font-semibold leading-5 text-[#4B382D] tabular-nums">
                    {pendingCount}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
