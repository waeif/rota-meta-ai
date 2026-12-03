import { Suspense, type ReactNode } from "react";
import { requireMember } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";

async function MemberGate({ children }: { children: ReactNode }) {
  await requireMember();
  return children;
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
