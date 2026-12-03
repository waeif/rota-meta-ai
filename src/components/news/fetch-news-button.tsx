"use client";

import { useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import { fetchNewsNow, type NewsActionResult } from "@/lib/news/news-actions";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

export function FetchNewsButton() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<NewsActionResult | null>(null);

  function fetchNow() {
    setResult(null);
    startTransition(async () => setResult(await fetchNewsNow()));
  }

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <button type="button" onClick={fetchNow} disabled={pending} className={buttonStyles({ variant: "secondary" })}>
        <Icon name="rss" className="size-4" />
        {pending ? "Haberler çekiliyor…" : "Şimdi çek"}
      </button>
      {result && (
        <p
          role={result.error ? "alert" : "status"}
          className={cn("max-w-xs text-xs sm:text-right", result.error ? "text-[#a2452f]" : "text-muted")}
        >
          {result.error ?? result.message}
        </p>
      )}
    </div>
  );
}
