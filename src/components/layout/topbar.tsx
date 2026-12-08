import { Suspense } from "react";
import { Logo } from "./logo";
import { MemberMobileNav } from "./member-nav";
import { NotificationsMenu } from "./notifications-menu";
import { UserMenu, UserMenuFallback } from "./user-menu";

export function Topbar() {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-background px-4 sm:px-6 lg:px-10">
      <MemberMobileNav />
      <Logo className="lg:hidden" nameClassName="hidden sm:block" />

      {/* Arama henüz geliştirilmedi; hazır olunca buraya eklenecek. */}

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
