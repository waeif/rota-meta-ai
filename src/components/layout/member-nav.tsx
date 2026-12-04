import { Suspense } from "react";
import { getMember } from "@/lib/auth/session";
import { countPostsByStatus } from "@/lib/posts/queries";
import { MobileNav } from "./mobile-nav";
import { SidebarNav } from "./sidebar-nav";

async function MemberSidebarNavContent() {
  const [member, counts] = await Promise.all([getMember(), countPostsByStatus()]);
  return <SidebarNav role={member?.role} pendingCount={counts["onay-bekliyor"]} />;
}

async function MemberMobileNavContent() {
  const [member, counts] = await Promise.all([getMember(), countPostsByStatus()]);
  return <MobileNav role={member?.role} pendingCount={counts["onay-bekliyor"]} />;
}

export function MemberSidebarNav() {
  return (
    <Suspense fallback={<SidebarNav />}>
      <MemberSidebarNavContent />
    </Suspense>
  );
}

export function MemberMobileNav() {
  return (
    <Suspense fallback={<MobileNav />}>
      <MemberMobileNavContent />
    </Suspense>
  );
}
