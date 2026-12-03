import type { Metadata } from "next";
import { Suspense } from "react";
import { Logo } from "@/components/layout/logo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Giriş",
};

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Logo className="justify-center" />

        <div className="mt-8 rounded-xl border border-line bg-surface p-6 sm:p-8">
          <h1 className="font-display text-3xl font-medium tracking-tight text-ink">Panele giriş</h1>
          <p className="mt-2 text-sm text-muted">Kulüp hesabınızın e-posta adresi ve şifresiyle giriş yapın.</p>

          <Suspense>
            <LoginForm />
          </Suspense>
        </div>

        <p className="mt-6 text-center text-xs leading-relaxed text-muted">
          Hesabınız yok mu? Panele yalnızca davetle katılınabilir.
          <br />
          Davet için kulüp yöneticinizle iletişime geçin.
        </p>
      </div>
    </main>
  );
}
