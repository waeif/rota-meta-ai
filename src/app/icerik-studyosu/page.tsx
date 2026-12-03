import type { Metadata } from "next";
import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ContentStudio } from "@/components/studio/content-studio";

export const metadata: Metadata = {
  title: "İçerik Stüdyosu",
};

export default function ContentStudioPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Üretim"
        title="İçerik Stüdyosu"
        description="Instagram gönderini hazırla, önizlemeyi kontrol et ve yönetici onayına gönder."
      />
      <Suspense fallback={<Card className="text-sm text-muted">İçerik stüdyosu yükleniyor…</Card>}>
        <ContentStudio />
      </Suspense>
    </div>
  );
}
