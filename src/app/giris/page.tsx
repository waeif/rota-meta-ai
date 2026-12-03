import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthScreen } from "@/components/layout/auth-screen";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Giriş",
};

export default function LoginPage() {
  return (
    <AuthScreen
      title="Panele giriş"
      description="Kulüp hesabınızın e-posta adresi ve şifresiyle giriş yapın."
      footer={
        <>
          Hesabınız yok mu? Panele yalnızca davetle katılınabilir.
          <br />
          Davet için kulüp yöneticinizle iletişime geçin.
        </>
      }
    >
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthScreen>
  );
}
