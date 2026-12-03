"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { postsByStatus } from "@/lib/mock/posts";
import type { Role } from "@/lib/auth/roles";
import { navigationFor } from "@/lib/navigation";
import { Icon } from "@/components/ui/icon";

const pendingCount = postsByStatus("onay-bekliyor").length;

function isActive(href: string, pathname: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

type SidebarNavProps = {
  role?: Role;
  onNavigate?: () => void;
};

export function SidebarNav({ role, onNavigate }: SidebarNavProps) {
  const pathname = usePathname();

  return (
    <nav aria-label="Ana menü">
      <ul className="space-y-0.5">
        {navigationFor(role).map((item) => {
          const active = isActive(item.href, pathname);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm",
                  active ? "bg-subtle font-medium text-ink" : "text-muted hover:bg-subtle/60 hover:text-ink",
                )}
              >
                <Icon name={item.icon} className={cn("size-4.5", active ? "text-accent" : "text-muted")} />
                <span className="truncate">{item.label}</span>
                {item.showPendingCount && pendingCount > 0 && (
                  <span className="ml-auto rounded-full bg-accent px-1.5 text-[11px] font-medium leading-5 text-white tabular-nums">
                    {pendingCount}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
