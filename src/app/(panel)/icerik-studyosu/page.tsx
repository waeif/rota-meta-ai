import type { Metadata } from "next";
import { hasPermission } from "@/lib/auth/session";
import { getNewsContent, getNewsItem } from "@/lib/news/items";
import { getClubSettings } from "@/lib/settings/club-settings";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ContentStudio } from "@/components/studio/content-studio";

export const metadata: Metadata = {
  title: "İçerik Stüdyosu",
};

export default async function ContentStudioPage({ searchParams }: PageProps<"/icerik-studyosu">) {
  const canCreate = await hasPermission("content.create");
  const { haber } = await searchParams;
  const newsId = canCreate && typeof haber === "string" ? haber : null;
  const [sourceNews, settings, sourceContent] = await Promise.all([
    newsId ? getNewsItem(newsId) : Promise.resolve(null),
    getClubSettings(),
    newsId ? getNewsContent(newsId) : Promise.resolve(""),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Üretim"
        title="İçerik Stüdyosu"
        description="Slaytın rengini, yazısını ve fotoğrafını ayarla; sonra yönetici onayına gönder."
      />
      {!canCreate ? (
        <Card className="text-sm text-muted">
          Rolün içerik oluşturmaya izin vermiyor. İçerik hazırlamak için Editör veya daha yüksek bir rol gerekir.
        </Card>
      ) : (
        <>
          {typeof haber === "string" && !sourceNews && (
            <Card className="text-sm text-muted">Seçilen haber bulunamadı veya haber merkezinden silinmiş.</Card>
          )}
          <ContentStudio
            sourceNews={sourceNews ?? undefined}
            sourceHasFullText={sourceContent.length > 0}
            defaultHashtags={settings.defaultHashtags}
          />
        </>
      )}
    </div>
  );
}
