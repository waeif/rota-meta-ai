import type { Metadata } from "next";
import { Suspense } from "react";
import { hasPermission } from "@/lib/auth/session";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ContentStudio } from "@/components/studio/content-studio";

export const metadata: Metadata = {
  title: "İçerik Stüdyosu",
};

export default async function ContentStudioPage() {
  const canCreate = await hasPermission("content.create");

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Üretim"
        title="İçerik Stüdyosu"
        description="Instagram gönderini hazırla, önizlemeyi kontrol et ve yönetici onayına gönder."
      />
      {canCreate ? (
        <Suspense fallback={<Card className="text-sm text-muted">İçerik stüdyosu yükleniyor…</Card>}>
          <ContentStudio />
        </Suspense>
      ) : (
        <Card className="text-sm text-muted">
          Rolün içerik oluşturmaya izin vermiyor. İçerik hazırlamak için Editör veya daha yüksek bir rol gerekir.
        </Card>
      )}
    </div>
  );
}
