import type { ReactNode } from "react";
import { Logo } from "./logo";

type AuthScreenProps = {
  title: string;
  description: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
};

export function AuthScreen({ title, description, children, footer }: AuthScreenProps) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm">
        <Logo className="justify-center" />

        <div className="mt-8 rounded-xl border border-line bg-surface p-6 sm:p-8">
          <h1 className="font-display text-3xl font-medium tracking-tight text-ink">{title}</h1>
          <p className="mt-2 text-sm text-muted">{description}</p>
          {children}
        </div>

        {footer && <p className="mt-6 text-center text-xs leading-relaxed text-muted">{footer}</p>}
      </div>
    </main>
  );
}
