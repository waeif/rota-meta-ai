import type { Metadata } from "next";
import { hasPermission } from "@/lib/auth/session";
import { postsByStatus } from "@/lib/mock/posts";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { ApprovalCenter } from "@/components/approval/approval-center";

export const metadata: Metadata = {
  title: "Onay Merkezi",
};

export default async function ApprovalCenterPage() {
  const canDecide = await hasPermission("content.approve");
  const pending = postsByStatus("onay-bekliyor").sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Kontrol"
        title="Onay Merkezi"
        description="AI haberlerinden ve manuel olarak hazırlanan taslakları incele. Yönetici onayı olmayan hiçbir içerik yayınlanmaz."
        actions={<Badge tone="warning">Kararlar şimdilik kaydedilmez</Badge>}
      />
      <ApprovalCenter items={pending} canDecide={canDecide} />
    </div>
  );
}
