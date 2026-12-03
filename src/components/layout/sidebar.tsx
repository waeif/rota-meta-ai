import { ClubCard } from "./club-card";
import { Logo } from "./logo";
import { MemberSidebarNav } from "./member-nav";

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-surface lg:flex">
      <div className="flex h-16 shrink-0 items-center px-5">
        <Logo />
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <MemberSidebarNav />
      </div>
      <div className="shrink-0 px-3 pb-5">
        <ClubCard />
      </div>
    </aside>
  );
}
