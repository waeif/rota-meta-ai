"use client";

import { useState, useTransition, type FormEvent } from "react";
import { roleLabels } from "@/lib/auth/roles";
import { createMember } from "@/lib/members/actions";
import {
  assignableRoles,
  NAME_LIMIT,
  roleDescriptions,
} from "@/lib/members/types";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, inputStyles } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";

type Created = { email: string; temporaryPassword: string; warning?: string };

export function MemberCreateForm() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);
  const [copied, setCopied] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    setError(null);
    setCopied(false);
    startTransition(async () => {
      const result = await createMember({
        email: String(data.get("email") ?? ""),
        fullName: String(data.get("fullName") ?? ""),
        role: String(data.get("role") ?? ""),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setCreated({
        email: result.email,
        temporaryPassword: result.temporaryPassword,
        warning: result.warning,
      });
      form.reset();
    });
  }

  async function copy() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(
        `E-posta: ${created.email}\nGeçici şifre: ${created.temporaryPassword}`,
      );
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <Card>
      <CardHeader
        title="Yeni üye"
        description="Hesap geçici şifreyle açılır. Şifreyi üyeye kendin ilet; üye ilk girişte kendi şifresini belirler."
      />

      {created && (
        <div
          role="status"
          className="mb-5 rounded-lg border border-accent/25 bg-accent/5 p-4 text-sm"
        >
          <p className="font-medium text-ink">
            {created.email} için hesap açıldı.
          </p>
          <p className="mt-2 text-xs text-muted">
            Geçici şifre (bir daha gösterilmeyecek):
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <code className="rounded-md bg-surface px-2.5 py-1.5 font-mono text-base tracking-wide text-ink ring-1 ring-line">
              {created.temporaryPassword}
            </code>
            <button
              type="button"
              onClick={copy}
              className={buttonStyles({ variant: "secondary", size: "sm" })}
            >
              <Icon name={copied ? "check" : "copy"} className="size-4" />
              {copied ? "Kopyalandı" : "Bilgileri kopyala"}
            </button>
          </div>
          {created.warning && (
            <p className="mt-2 text-xs text-[#94651d]">{created.warning}</p>
          )}
        </div>
      )}

      <form onSubmit={submit} className="space-y-4">
        <Field label="Ad soyad" htmlFor="member-name">
          <input
            id="member-name"
            name="fullName"
            required
            maxLength={NAME_LIMIT}
            className={inputStyles}
          />
        </Field>
        <Field label="E-posta" htmlFor="member-email">
          <input
            id="member-email"
            name="email"
            type="email"
            required
            autoComplete="off"
            placeholder="ornek@bartin.edu.tr"
            className={inputStyles}
          />
        </Field>
        <Field label="Rol" htmlFor="member-role">
          <select
            id="member-role"
            name="role"
            defaultValue="editor"
            className={inputStyles}
          >
            {assignableRoles.map((role) => (
              <option key={role} value={role}>
                {roleLabels[role]} — {roleDescriptions[role]}
              </option>
            ))}
          </select>
        </Field>
        {error && (
          <p role="alert" className="text-sm text-[#a2452f]">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending} className={buttonStyles()}>
          {pending ? "Hesap açılıyor…" : "Üyeyi ekle"}
        </button>
      </form>
    </Card>
  );
}
