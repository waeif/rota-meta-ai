import type { Metadata } from "next";
import { listPosts } from "@/lib/posts/queries";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { PublishingCalendar } from "@/components/calendar/publishing-calendar";

export const metadata: Metadata = {
  title: "Yayın Takvimi",
};

export default async function PublishingCalendarPage() {
  const { posts, error } = await listPosts({
    statuses: ["planlandi", "yayinlandi", "onay-bekliyor"],
    orderBy: "publish_at",
    ascending: true,
  });

  const today = new Date();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Planlama"
        title="Yayın Takvimi"
        description="Planlanan, yayınlanan ve onay bekleyen Instagram gönderilerini tarih ve saatleriyle takip et."
      />
      {error ? (
        <Card className="text-sm text-[#a2452f]">Takvim yüklenemedi. Sayfayı yenileyip tekrar dene.</Card>
      ) : (
        <PublishingCalendar posts={posts} initialYear={today.getFullYear()} initialMonth={today.getMonth()} />
      )}
    </div>
  );
}
