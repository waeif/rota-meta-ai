import { Suspense } from "react";
import { getMember } from "@/lib/auth/session";
import { MobileNav } from "./mobile-nav";
import { SidebarNav } from "./sidebar-nav";

async function MemberSidebarNavContent() {
  const member = await getMember();
  return <SidebarNav role={member?.role} />;
}

async function MemberMobileNavContent() {
  const member = await getMember();
  return <MobileNav role={member?.role} />;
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
