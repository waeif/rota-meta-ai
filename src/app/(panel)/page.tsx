import type { Metadata } from "next";
import { Suspense } from "react";
import { after } from "next/server";
import { refreshNewsInBackground } from "@/lib/news/ingest";
import { countRecentNews, listNews } from "@/lib/news/items";
import { countPostsByStatus, listPosts } from "@/lib/posts/queries";
import { getMember } from "@/lib/auth/session";
import { CurrentDate } from "@/components/dashboard/current-date";
import { LatestNews } from "@/components/dashboard/latest-news";
import { RecentContents } from "@/components/dashboard/recent-contents";
import { StatCard, type Stat } from "@/components/dashboard/stat-card";
import { UpcomingPublications } from "@/components/dashboard/upcoming-publications";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: { absolute: "Genel Bakış | Rota Meta AI" },
};

async function GreetingName() {
  const member = await getMember();
  return member ? `, ${member.displayName}` : null;
}

export default async function DashboardPage() {
  const [latestNews, weeklyNewsCount, counts, recent, upcoming] = await Promise.all([
    listNews(3),
    countRecentNews(7),
    countPostsByStatus(),
    listPosts({ limit: 6 }),
    listPosts({ statuses: ["planlandi"], orderBy: "publish_at", ascending: true, limit: 5 }),
  ]);
  after(refreshNewsInBackground);

  const totalPosts = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const stats: Stat[] = [
    { label: "Toplam İçerik", value: totalPosts, hint: "Tüm durumlardaki içerikler", icon: "file-text" },
    { label: "Yayınlanan İçerik", value: counts.yayinlandi, hint: "Instagram'da yayında", icon: "send" },
    { label: "Onay Bekleyen", value: counts["onay-bekliyor"], hint: "Yönetici incelemesi bekliyor", icon: "shield-check" },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={
          <Suspense fallback={<span>&nbsp;</span>}>
            <CurrentDate />
          </Suspense>
        }
        title={
          <>
            Hoş geldin
            <Suspense fallback={null}>
              <GreetingName />
            </Suspense>
          </>
        }
        description="Rota Meta Kariyer Kulübü'nün içerik, onay ve yayın akışına genel bakış."
      />

      <section aria-label="Özet istatistikler" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <StatCard key={stat.label} stat={stat} />
        ))}
        <StatCard
          stat={{ label: "Teknoloji Haberi", value: weeklyNewsCount, hint: "Son 7 günde toplanan", icon: "newspaper" }}
        />
      </section>

      <div className="grid gap-6 xl:grid-cols-3">
        <RecentContents items={recent.posts} className="xl:col-span-2" />
        <UpcomingPublications items={upcoming.posts} />
      </div>

      <LatestNews items={latestNews.items} />
    </div>
  );
}
