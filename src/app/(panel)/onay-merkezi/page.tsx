import type { Metadata } from "next";
import { hasPermission } from "@/lib/auth/session";
import { listPosts } from "@/lib/posts/queries";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ApprovalCenter } from "@/components/approval/approval-center";
import { PostDecisions } from "@/components/approval/post-decisions";

export const metadata: Metadata = {
  title: "Onay Merkezi",
};

export default async function ApprovalCenterPage() {
  const [canDecide, pending, decided] = await Promise.all([
    hasPermission("content.approve"),
    listPosts({ statuses: ["onay-bekliyor"] }),
    listPosts({ statuses: ["planlandi", "reddedildi", "yayinlandi"], orderBy: "publish_at" }),
  ]);

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Kontrol"
        title="Onay Merkezi"
        description="AI haberlerinden ve manuel olarak hazırlanan içerikleri incele. Yönetici onayı olmayan hiçbir içerik yayınlanmaz."
      />

      {pending.error ? (
        <Card className="text-sm text-[#a2452f]">Onay bekleyen içerikler yüklenemedi. Sayfayı yenileyip tekrar dene.</Card>
      ) : (
        <ApprovalCenter items={pending.posts} canDecide={canDecide} />
      )}

      {decided.error ? (
        <Card className="text-sm text-[#a2452f]">Karar listesi yüklenemedi. Sayfayı yenileyip tekrar dene.</Card>
      ) : (
        <PostDecisions items={decided.posts} canDecide={canDecide} />
      )}
    </div>
  );
}
