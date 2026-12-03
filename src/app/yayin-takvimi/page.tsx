import type { Metadata } from "next";
import { posts } from "@/lib/mock/posts";
import { PageHeader } from "@/components/ui/page-header";
import { PublishingCalendar } from "@/components/calendar/publishing-calendar";

export const metadata: Metadata = {
  title: "Yayın Takvimi",
};

export default function PublishingCalendarPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Planlama"
        title="Yayın Takvimi"
        description="Planlanan, yayınlanan ve onay bekleyen Instagram gönderilerini tarih ve saatleriyle takip et."
      />
      <PublishingCalendar posts={posts} initialYear={2026} initialMonth={11} />
    </div>
  );
}
