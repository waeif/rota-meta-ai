import type { Metadata } from "next";
import { roleLabels } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { roleDescriptions } from "@/lib/members/types";
import {
  PasswordForm,
  ProfileNameForm,
} from "@/components/profile/profile-forms";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";

export const metadata: Metadata = {
  title: "Profil",
};

export default async function ProfilePage() {
  const member = await requireMember();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Hesap"
        title="Profil"
        description="Adını ve şifreni buradan değiştirebilirsin."
      />

      {member.mustChangePassword && (
        <Card className="border-[#94651d]/30 bg-[#f8eedc] text-sm text-[#94651d]">
          Hesabın geçici bir şifreyle açıldı. Devam etmeden önce aşağıdan kendi
          şifreni belirle.
        </Card>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Hesap bilgileri" />
          <dl className="mb-5 space-y-3 text-sm">
            <div>
              <dt className="text-xs text-muted">E-posta</dt>
              <dd className="text-ink">{member.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted">Rol</dt>
              <dd className="mt-1 flex flex-wrap items-center gap-2">
                <Badge tone="accent">{roleLabels[member.role]}</Badge>
                <span className="text-xs text-muted">
                  {roleDescriptions[member.role]}
                </span>
              </dd>
            </div>
          </dl>
          <ProfileNameForm defaultName={member.displayName} />
        </Card>

        <Card>
          <CardHeader
            title="Şifre"
            description="E-posta adresini ve rolünü yalnızca Ana Admin değiştirebilir."
          />
          <PasswordForm />
        </Card>
      </div>
    </div>
  );
}
