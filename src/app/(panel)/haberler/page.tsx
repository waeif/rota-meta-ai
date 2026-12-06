import type { Metadata } from "next";
import { after } from "next/server";
import { hasPermission } from "@/lib/auth/session";
import { refreshNewsInBackground } from "@/lib/news/ingest";
import { listNews } from "@/lib/news/items";
import { getClubSettings } from "@/lib/settings/club-settings";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { FetchNewsButton } from "@/components/news/fetch-news-button";
import { NewsList } from "@/components/news/news-list";

export const metadata: Metadata = {
  title: "Teknoloji Haberleri",
};

export default async function NewsPage() {
  const [canCreate, canManage] = await Promise.all([
    hasPermission("content.create"),
    hasPermission("news.manage"),
  ]);
  const [{ items, error }, settings] = await Promise.all([listNews(), getClubSettings()]);
  after(refreshNewsInBackground);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Gündem"
        title="Teknoloji Haberleri"
        description="Haber kaynaklarından otomatik olarak toplanan haberler. Bir haberden Instagram içeriği oluşturmak için “AI ile İçerik Oluştur” butonunu kullan."
        actions={canManage ? <FetchNewsButton /> : undefined}
      />
      {error ? (
        <Card className="text-sm text-[#a2452f]">
          Haberler yüklenemedi. Veritabanı kurulumunun tamamlandığından emin ol ve sayfayı yenile.
        </Card>
      ) : (
        <NewsList
          items={items}
          canCreate={canCreate}
          canDismiss={canManage}
          recommendedScore={settings.recommendedScore}
        />
      )}
    </div>
  );
}
