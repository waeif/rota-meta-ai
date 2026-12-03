import type { Metadata } from "next";
import { Suspense } from "react";
import { after } from "next/server";
import { ingestNewsIfStale } from "@/lib/news/ingest";
import { countRecentNews, listNews } from "@/lib/news/items";
import { posts, postsByStatus } from "@/lib/mock/posts";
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

const stats: Stat[] = [
  { label: "Toplam İçerik", value: posts.length, hint: "Tüm durumlardaki içerikler", icon: "file-text" },
  {
    label: "Yayınlanan İçerik",
    value: postsByStatus("yayinlandi").length,
    hint: "Instagram'da yayında",
    icon: "send",
  },
  {
    label: "Onay Bekleyen",
    value: postsByStatus("onay-bekliyor").length,
    hint: "Yönetici incelemesi bekliyor",
    icon: "shield-check",
  },
];

async function GreetingName() {
  const member = await getMember();
  return member ? `, ${member.displayName}` : null;
}

export default async function DashboardPage() {
  const [latestNews, weeklyNewsCount] = await Promise.all([listNews(3), countRecentNews(7)]);
  after(ingestNewsIfStale);

  const recent = [...posts].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6);
  const upcoming = postsByStatus("planlandi")
    .sort((a, b) => a.publishAt.localeCompare(b.publishAt))
    .slice(0, 5);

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
        <RecentContents items={recent} className="xl:col-span-2" />
        <UpcomingPublications items={upcoming} />
      </div>

      <LatestNews items={latestNews.items} />
    </div>
  );
}
