import type { Metadata } from "next";
import { signOut } from "@/lib/auth/actions";
import { AuthScreen } from "@/components/layout/auth-screen";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export const metadata: Metadata = {
  title: "Erişim yok",
};

export default function NoAccessPage() {
  return (
    <AuthScreen
      title="Panele erişimin yok"
      description="Hesabın pasifleştirilmiş ya da henüz panele tanımlanmamış olabilir. Erişim için kulüp yöneticinle iletişime geç."
    >
      <form action={signOut} className="mt-6">
        <button type="submit" className={buttonStyles({ variant: "secondary", className: "w-full" })}>
          <Icon name="log-out" className="size-4" />
          Çıkış yap
        </button>
      </form>
    </AuthScreen>
  );
}
