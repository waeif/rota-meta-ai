import type { Metadata } from "next";
import { hasPermission } from "@/lib/auth/session";
import { INSTAGRAM_HANDLE } from "@/lib/mock/user";
import { getClubSettings } from "@/lib/settings/club-settings";
import { AiSettingsForm } from "@/components/settings/ai-settings-form";
import { Badge } from "@/components/ui/badge";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, inputStyles } from "@/components/ui/field";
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
  const [settings, canEdit] = await Promise.all([
    getClubSettings(),
    hasPermission("settings.manage"),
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
          <CardHeader title="Kulüp Bilgileri" />
          <div className="space-y-4">
            <Field label="Kulüp adı" htmlFor="club-name">
              <input
                id="club-name"
                defaultValue="Rota Meta Kariyer Kulübü"
                className={inputStyles}
              />
            </Field>
            <Field label="Üniversite" htmlFor="university">
              <input
                id="university"
                defaultValue="Bartın Üniversitesi"
                className={inputStyles}
              />
            </Field>
            <Field label="İletişim e-postası" htmlFor="club-email">
              <input
                id="club-email"
                type="email"
                placeholder="kulup@ornek.edu.tr"
                className={inputStyles}
              />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Instagram Hesabı"
            action={<Badge tone="warning">Bağlı değil</Badge>}
          />
          <div className="space-y-4">
            <Field label="Kullanıcı adı" htmlFor="instagram-handle">
              <input
                id="instagram-handle"
                defaultValue={`@${INSTAGRAM_HANDLE}`}
                className={inputStyles}
              />
            </Field>
            <p className="text-sm leading-relaxed text-muted">
              Otomatik yayınlama için Meta Graph API bağlantısı ileride bu
              bölümden yapılacak. Erişim anahtarları yalnızca sunucu tarafında
              saklanır.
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

      <div className="flex flex-col items-start gap-2 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-end">
        <p className="text-xs text-muted">
          Kulüp bilgileri ve Instagram ayarları yakında kaydedilebilecek.
        </p>
        <button type="button" disabled className={buttonStyles()}>
          Değişiklikleri Kaydet
        </button>
      </div>
    </div>
  );
}
