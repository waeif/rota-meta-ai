"use client";

import { useState, useTransition } from "react";
import { deleteSource, setSourceActive } from "@/lib/news/source-actions";
import { buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

type SourceRowActionsProps = {
  id: string;
  name: string;
  isActive: boolean;
};

export function SourceRowActions({ id, name, isActive }: SourceRowActionsProps) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: () => Promise<{ error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.error) setError(result.error);
    });
  }

  function remove() {
    if (!window.confirm(`“${name}” kaynağı silinsin mi? Bu işlem geri alınamaz.`)) return;
    run(() => deleteSource(id));
  }

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => setSourceActive(id, !isActive))}
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          {isActive ? "Durdur" : "Etkinleştir"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={remove}
          aria-label={`${name} kaynağını sil`}
          className={buttonStyles({ variant: "ghost", size: "sm" })}
        >
          <Icon name="trash" className="size-4" />
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-[#a2452f]">
          {error}
        </p>
      )}
    </div>
  );
}
