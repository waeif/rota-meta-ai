import type { Metadata } from "next";
import { news, sortNewsByDate } from "@/lib/mock/news";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { NewsList } from "@/components/news/news-list";

export const metadata: Metadata = {
  title: "Teknoloji Haberleri",
};

export default function NewsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Gündem"
        title="Teknoloji Haberleri"
        description="Yapay zekâ, yazılım ve teknoloji dünyasından derlenen haberler. Bir haberden Instagram içeriği oluşturmak için “AI ile İçerik Oluştur” butonunu kullan."
        actions={<Badge tone="warning">Temsili veriler</Badge>}
      />
      <NewsList items={sortNewsByDate(news)} />
    </div>
  );
}
