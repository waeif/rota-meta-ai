"use client";

import { useActionState } from "react";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";
import { newsCategories, newsCategoryLabels } from "@/lib/news/categories";
import { submitSource, type SourceFormState } from "@/lib/news/source-actions";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Field, inputStyles } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";

const initialState: SourceFormState = { status: "idle" };

export function SourceForm() {
  const [state, formAction, pending] = useActionState(submitSource, initialState);
  const values = state.values;

  return (
    <Card>
      <CardHeader
        title="Yeni kaynak"
        description="Site adresini girmen yeterli; RSS adresi otomatik bulunur. Kaydetmeden önce test edebilirsin."
      />

      <form action={formAction} className="space-y-4">
        <Field label="Kaynak adı" htmlFor="source-name">
          <input
            id="source-name"
            name="name"
            maxLength={80}
            defaultValue={values?.name}
            placeholder="Örn. Webrazzi"
            className={inputStyles}
          />
        </Field>
        <Field label="Site adresi" htmlFor="source-site">
          <input
            id="source-site"
            name="siteUrl"
            inputMode="url"
            defaultValue={values?.siteUrl}
            placeholder="https://webrazzi.com"
            className={inputStyles}
          />
        </Field>
        <Field label="RSS adresi" htmlFor="source-feed" hint="İsteğe bağlı. Boş bırakırsan site adresinden bulunur.">
          <input
            id="source-feed"
            name="feedUrl"
            inputMode="url"
            defaultValue={values?.feedUrl}
            placeholder="https://webrazzi.com/feed/"
            className={inputStyles}
          />
        </Field>
        <Field label="Kategori" htmlFor="source-category">
          <select
            id="source-category"
            name="category"
            defaultValue={values?.category ?? "teknoloji"}
            className={inputStyles}
          >
            {newsCategories.map((category) => (
              <option key={category} value={category}>
                {newsCategoryLabels[category]}
              </option>
            ))}
          </select>
        </Field>

        {state.message && (
          <p
            role={state.status === "error" ? "alert" : "status"}
            className={cn(
              "rounded-lg border px-3 py-2 text-sm",
              state.status === "error"
                ? "border-[#a2452f]/20 bg-[#f7e6e1] text-[#a2452f]"
                : "border-[#56703f]/20 bg-[#eef2e8] text-[#56703f]",
            )}
          >
            {state.message}
          </p>
        )}

        {state.preview && (
          <div className="rounded-lg border border-line bg-subtle/50 p-4">
            <p className="text-xs font-medium text-ink">RSS bulundu</p>
            <p className="mt-0.5 break-all text-xs text-muted">{state.preview.feedUrl}</p>
            <ul className="mt-3 space-y-2.5">
              {state.preview.items.map((item) => (
                <li key={item.link} className="text-sm">
                  <a
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-ink hover:text-accent"
                  >
                    {item.title}
                  </a>
                  {item.publishedAt && (
                    <span className="mt-0.5 block text-xs text-muted">{formatDate(item.publishedAt, "dateTime")}</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 pt-1 sm:flex-row sm:justify-end">
          <button
            type="submit"
            name="intent"
            value="test"
            disabled={pending}
            className={buttonStyles({ variant: "secondary" })}
          >
            <Icon name="search" className="size-4" />
            Test et
          </button>
          <button type="submit" name="intent" value="create" disabled={pending} className={buttonStyles()}>
            <Icon name="check" className="size-4" />
            {pending ? "Kontrol ediliyor…" : "Kaynağı ekle"}
          </button>
        </div>
      </form>
    </Card>
  );
}
