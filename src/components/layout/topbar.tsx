import { Suspense } from "react";
import { Icon } from "@/components/ui/icon";
import { Logo } from "./logo";
import { MemberMobileNav } from "./member-nav";
import { NotificationsMenu } from "./notifications-menu";
import { UserMenu, UserMenuFallback } from "./user-menu";

export function Topbar() {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-background px-4 sm:px-6 lg:px-10">
      <MemberMobileNav />
      <Logo className="lg:hidden" nameClassName="hidden sm:block" />

      <label className="relative ml-4 hidden max-w-sm flex-1 md:block lg:ml-0">
        <span className="sr-only">Ara</span>
        <Icon
          name="search"
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
        />
        <input
          type="search"
          placeholder="İçerik, haber veya etkinlik ara…"
          className="h-9 w-full rounded-lg border border-line bg-surface pl-9 pr-3 text-sm text-ink placeholder:text-muted/70 focus:border-accent/50 focus:outline-none focus:ring-2 focus:ring-accent/15"
        />
      </label>

      <div className="ml-auto flex items-center gap-2 sm:gap-3">
        <NotificationsMenu />
        <span className="hidden h-6 w-px bg-line sm:block" />
        <Suspense fallback={<UserMenuFallback />}>
          <UserMenu />
        </Suspense>
      </div>
    </header>
  );
}
