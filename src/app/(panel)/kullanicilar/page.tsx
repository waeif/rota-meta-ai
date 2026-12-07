import type { Metadata } from "next";
import { can } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { listMembers } from "@/lib/members/queries";
import { MemberCreateForm } from "@/components/members/member-create-form";
import { MemberList } from "@/components/members/member-list";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Kullanıcılar",
};

const header = (
  <PageHeader
    eyebrow="Sistem"
    title="Kullanıcılar"
    description="Panele kimlerin girebileceğini ve ne yapabileceğini yönet. Herkese açık kayıt kapalı; üyeleri yalnızca buradan eklersin."
    actions={<Badge tone="accent">Yalnızca Ana Admin</Badge>}
  />
);

export default async function MembersPage() {
  const member = await requireMember();
  if (!can(member.role, "users.manage")) {
    return (
      <div className="space-y-8">
        {header}
        <Card className="text-sm text-muted">
          Bu sayfaya yalnızca Ana Admin erişebilir.
        </Card>
      </div>
    );
  }

  const { members, error } = await listMembers();

  return (
    <div className="space-y-8">
      {header}
      <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
        {error ? (
          <Card className="text-sm text-[#a2452f]">
            Üyeler yüklenemedi. Sayfayı yenileyip tekrar dene.
          </Card>
        ) : (
          <MemberList members={members} currentUserId={member.id} />
        )}
        <MemberCreateForm />
      </div>
    </div>
  );
}
