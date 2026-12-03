import type { Metadata } from "next";
import { hasPermission } from "@/lib/auth/session";
import { news, sortNewsByDate } from "@/lib/mock/news";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { NewsList } from "@/components/news/news-list";

export const metadata: Metadata = {
  title: "Teknoloji Haberleri",
};

export default async function NewsPage() {
  const canCreate = await hasPermission("content.create");

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Gündem"
        title="Teknoloji Haberleri"
        description="Yapay zekâ, yazılım ve teknoloji dünyasından derlenen haberler. Bir haberden Instagram içeriği oluşturmak için “AI ile İçerik Oluştur” butonunu kullan."
        actions={<Badge tone="warning">Temsili veriler</Badge>}
      />
      <NewsList items={sortNewsByDate(news)} canCreate={canCreate} />
    </div>
  );
}
