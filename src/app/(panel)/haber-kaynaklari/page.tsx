import type { Metadata } from "next";
import { hasPermission } from "@/lib/auth/session";
import { listNewsSources } from "@/lib/news/sources";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { SourceForm } from "@/components/news-sources/source-form";
import { SourceList } from "@/components/news-sources/source-list";

export const metadata: Metadata = {
  title: "Haber Kaynakları",
};

const header = (
  <PageHeader
    eyebrow="Gündem"
    title="Haber Kaynakları"
    description="Teknoloji haberlerinin çekileceği siteleri yönet. Haberler bu sitelerin RSS akışlarından alınır."
    actions={<Badge tone="accent">Yalnızca Ana Admin</Badge>}
  />
);

export default async function NewsSourcesPage() {
  if (!(await hasPermission("news_sources.manage"))) {
    return (
      <div className="space-y-8">
        {header}
        <Card className="text-sm text-muted">Bu sayfaya yalnızca Ana Admin erişebilir.</Card>
      </div>
    );
  }

  const { sources, error } = await listNewsSources();

  return (
    <div className="space-y-8">
      {header}
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
        {error ? (
          <Card className="text-sm text-[#a2452f]">
            Kaynaklar yüklenemedi. Veritabanı kurulumunun tamamlandığından emin ol ve sayfayı yenile.
          </Card>
        ) : (
          <SourceList sources={sources} />
        )}
        <SourceForm />
      </div>
    </div>
  );
}
