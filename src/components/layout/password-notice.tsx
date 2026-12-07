"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** Geçici şifreyle açılan hesaplara, şifrelerini değiştirene kadar her sayfada gösterilir. */
export function PasswordNotice() {
  const pathname = usePathname();
  if (pathname === "/profil") return null;

  return (
    <div
      role="status"
      className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#94651d]/30 bg-[#f8eedc] px-4 py-3 text-sm text-[#94651d]"
    >
      <span>
        Hesabın geçici bir şifreyle açıldı. Lütfen kendi şifreni belirle.
      </span>
      <Link href="/profil" className="font-medium underline underline-offset-2">
        Şifreyi değiştir
      </Link>
    </div>
  );
}
