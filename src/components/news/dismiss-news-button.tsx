"use client";

import { useState, useTransition } from "react";
import { dismissNews } from "@/lib/news/news-actions";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export function DismissNewsButton({ id, title }: { id: string; title: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function dismiss() {
    if (!window.confirm(`“${title}” haber merkezinden silinsin mi? Bu haber tekrar çekilmez.`)) return;
    setError(null);
    startTransition(async () => {
      const result = await dismissNews(id);
      if (result.error) setError(result.error);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={dismiss}
        disabled={pending}
        aria-label="Haberi sil"
        title="Haberi sil"
        className={buttonStyles({ variant: "ghost", size: "sm" })}
      >
        <Icon name="trash" className="size-4" />
      </button>
      {error && (
        <p role="alert" className="w-full text-xs text-[#a2452f]">
          {error}
        </p>
      )}
    </>
  );
}
