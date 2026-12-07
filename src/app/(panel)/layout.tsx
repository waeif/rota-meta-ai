import { Suspense, type ReactNode } from "react";
import { requireMember } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";
import { PasswordNotice } from "@/components/layout/password-notice";

async function MemberGate({ children }: { children: ReactNode }) {
  const member = await requireMember();
  return (
    <>
      {member.mustChangePassword && <PasswordNotice />}
      {children}
    </>
  );
}

function PageFallback() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Sayfa yükleniyor">
      <div className="h-24 max-w-xl rounded-xl bg-subtle" />
      <div className="h-64 rounded-xl bg-subtle" />
    </div>
  );
}

export default function PanelLayout({ children }: LayoutProps<"/">) {
  return (
    <AppShell>
      <Suspense fallback={<PageFallback />}>
        <MemberGate>{children}</MemberGate>
      </Suspense>
    </AppShell>
  );
}
