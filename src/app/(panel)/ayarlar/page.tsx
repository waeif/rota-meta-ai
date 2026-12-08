import type { Metadata } from "next";
import { hasPermission } from "@/lib/auth/session";
import { getInstagramStatus } from "@/lib/instagram/actions";
import { getClubSettings } from "@/lib/settings/club-settings";
import { AiSettingsForm } from "@/components/settings/ai-settings-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Ayarlar",
};

const notificationRules = [
  {
    label: "İçerik onaya gönderildiğinde",
    audience: "Ana Admin ve Admin'lere",
  },
  {
    label: "İçerik onaylandığında, reddedildiğinde veya yayınlandığında",
    audience: "içeriği hazırlayana",
  },
  {
    label: "Yapay zekâ yeni önerilen haber bulduğunda",
    audience: "Ana Admin ve Admin'lere",
  },
  { label: "Rol değiştiğinde", audience: "rolü değişen üyeye" },
];

export default async function SettingsPage() {
  const [settings, canEdit, instagram] = await Promise.all([
    getClubSettings(),
    hasPermission("settings.manage"),
    getInstagramStatus(),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Sistem"
        title="Ayarlar"
        description="Kulüp bilgilerini, Instagram bağlantısını ve yayın kurallarını yönet."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <AiSettingsForm settings={settings} canEdit={canEdit} />


        <Card>
          <CardHeader
            title="Instagram Hesabı"
            action={
              instagram.connected ? <Badge tone="success">Bağlı</Badge> : <Badge tone="warning">Bağlı değil</Badge>
            }
          />
          <div className="space-y-3 text-sm leading-relaxed">
            {instagram.connected ? (
              <p className="text-ink">
                Paylaşımlar <span className="font-medium">@{instagram.username}</span> hesabına yapılır
                {instagram.accountType ? ` (${instagram.accountType})` : ""}.
              </p>
            ) : (
              <p className="text-[#a2452f]">{instagram.reason}</p>
            )}
            <p className="text-muted">
              Onaylanan içerikler Onay Merkezi&apos;nde &quot;Instagram&apos;da paylaş&quot; ile, Ana Admin, Admin veya
              Editör&apos;ün son onayıyla paylaşılır; otomatik paylaşım yapılmaz. Erişim anahtarı yalnızca sunucuda
              (INSTAGRAM_ACCESS_TOKEN) saklanır. Meta panelinden alınan sistem kullanıcısı anahtarının süresi dolmaz;
              Instagram girişiyle alınan anahtar 60 günde bir yenilenmelidir.
            </p>
          </div>
        </Card>

        <Card>
          <CardHeader title="Yayın Kuralları" />
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked
              disabled
              readOnly
              className="mt-0.5 size-4 accent-accent"
            />
            <span>
              <span className="block text-sm font-medium text-ink">
                Yönetici onayı zorunlu
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                Hiçbir içerik yönetici onayı olmadan Instagram&apos;da
                yayınlanmaz. Bu kural kapatılamaz.
              </span>
            </span>
          </label>
        </Card>

        <Card>
          <CardHeader
            title="Bildirimler"
            description="Bildirimler üst çubuktaki zilde görünür. İşlemi yapan kişiye kendi işlemi için bildirim gitmez."
          />
          <ul className="space-y-3">
            {notificationRules.map((rule) => (
              <li key={rule.label} className="flex items-start gap-3 text-sm">
                <span
                  className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent"
                  aria-hidden="true"
                />
                <span>
                  <span className="block text-ink">{rule.label}</span>
                  <span className="block text-xs text-muted">
                    {rule.audience}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

    </div>
  );
}
