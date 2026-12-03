"use client";

import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { signIn, type SignInState } from "@/lib/auth/actions";
import { buttonStyles } from "@/components/ui/button";
import { Field, inputStyles } from "@/components/ui/field";

const initialState: SignInState = {};

export function LoginForm() {
  const searchParams = useSearchParams();
  const [state, formAction, pending] = useActionState(signIn, initialState);

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <input type="hidden" name="sonraki" value={searchParams.get("sonraki") ?? "/"} />

      <Field label="E-posta" htmlFor="email">
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state.email}
          className={inputStyles}
        />
      </Field>

      <Field label="Şifre" htmlFor="password">
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={inputStyles}
        />
      </Field>

      {state.error && (
        <p role="alert" className="rounded-lg border border-[#a2452f]/20 bg-[#f7e6e1] px-3 py-2 text-sm text-[#a2452f]">
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending} className={buttonStyles({ className: "w-full" })}>
        {pending ? "Giriş yapılıyor…" : "Giriş yap"}
      </button>
    </form>
  );
}
