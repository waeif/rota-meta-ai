"use client";

import { useState, useTransition, type FormEvent } from "react";
import {
  changeOwnPassword,
  updateOwnName,
  type MemberActionResult,
} from "@/lib/members/actions";
import { NAME_LIMIT, PASSWORD_MIN_LENGTH } from "@/lib/members/types";
import { buttonStyles } from "@/components/ui/button";
import { Field, inputStyles } from "@/components/ui/field";

function useAction() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<MemberActionResult | null>(null);

  function run(
    action: () => Promise<MemberActionResult>,
    onSuccess?: () => void,
  ) {
    setResult(null);
    startTransition(async () => {
      const next = await action();
      setResult(next);
      if (next.ok) onSuccess?.();
    });
  }

  const feedback = result ? (
    result.ok ? (
      <p role="status" className="text-sm text-[#56703f]">
        {result.message ?? "Kaydedildi."}
      </p>
    ) : (
      <p role="alert" className="text-sm text-[#a2452f]">
        {result.error}
      </p>
    )
  ) : null;

  return { pending, run, feedback };
}

export function ProfileNameForm({ defaultName }: { defaultName: string }) {
  const { pending, run, feedback } = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(
      new FormData(event.currentTarget).get("fullName") ?? "",
    );
    run(() => updateOwnName(name));
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Ad soyad" htmlFor="profile-name">
        <input
          id="profile-name"
          name="fullName"
          required
          maxLength={NAME_LIMIT}
          defaultValue={defaultName}
          className={inputStyles}
        />
      </Field>
      {feedback}
      <button type="submit" disabled={pending} className={buttonStyles()}>
        {pending ? "Kaydediliyor…" : "Adı kaydet"}
      </button>
    </form>
  );
}

export function PasswordForm() {
  const { pending, run, feedback } = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    run(
      () =>
        changeOwnPassword({
          currentPassword: String(data.get("currentPassword") ?? ""),
          newPassword: String(data.get("newPassword") ?? ""),
          confirmPassword: String(data.get("confirmPassword") ?? ""),
        }),
      () => form.reset(),
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Mevcut şifre" htmlFor="current-password">
        <input
          id="current-password"
          name="currentPassword"
          type="password"
          required
          autoComplete="current-password"
          className={inputStyles}
        />
      </Field>
      <Field
        label="Yeni şifre"
        htmlFor="new-password"
        hint={`En az ${PASSWORD_MIN_LENGTH} karakter.`}
      >
        <input
          id="new-password"
          name="newPassword"
          type="password"
          required
          minLength={PASSWORD_MIN_LENGTH}
          maxLength={72}
          autoComplete="new-password"
          className={inputStyles}
        />
      </Field>
      <Field label="Yeni şifre (tekrar)" htmlFor="confirm-password">
        <input
          id="confirm-password"
          name="confirmPassword"
          type="password"
          required
          minLength={PASSWORD_MIN_LENGTH}
          maxLength={72}
          autoComplete="new-password"
          className={inputStyles}
        />
      </Field>
      {feedback}
      <button type="submit" disabled={pending} className={buttonStyles()}>
        {pending ? "Değiştiriliyor…" : "Şifreyi değiştir"}
      </button>
    </form>
  );
}
