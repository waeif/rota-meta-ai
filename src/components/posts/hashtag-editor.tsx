"use client";

import { useState, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import { HASHTAG_LIMIT, parseHashtags } from "@/lib/posts/types";
import { buttonStyles } from "@/components/ui/button";
import { inputStyles } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";

type HashtagEditorProps = {
  id: string;
  value: string[];
  onChange: (next: string[]) => void;
};

/** Hashtag ekleme, tek tek silme ve tek tıkla kopyalama. */
export function HashtagEditor({ id, value, onChange }: HashtagEditorProps) {
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);

  function commit(text: string) {
    const added = parseHashtags(text);
    if (added.length > 0) onChange(parseHashtags([...value, ...added].join(" ")));
    setDraft("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === "," || event.key === " ") {
      event.preventDefault();
      commit(draft);
    } else if (event.key === "Backspace" && !draft && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(value.join(" "));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-2">
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Eklenen hashtag'ler">
          {value.map((tag) => (
            <li
              key={tag}
              className="inline-flex items-center gap-1 rounded-full border border-line bg-subtle py-0.5 pl-2.5 pr-1 text-xs text-ink"
            >
              {tag}
              <button
                type="button"
                onClick={() => onChange(value.filter((item) => item !== tag))}
                aria-label={`${tag} etiketini kaldır`}
                className="grid size-4 place-items-center rounded-full text-muted hover:bg-white hover:text-[#a2452f]"
              >
                <Icon name="x" className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-2">
        <input
          id={id}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          onBlur={() => commit(draft)}
          onPaste={(event) => {
            event.preventDefault();
            commit(draft + " " + event.clipboardData.getData("text"));
          }}
          placeholder="Hashtag yaz, Enter ile ekle"
          className={cn(inputStyles, "flex-1")}
        />
        <button
          type="button"
          onClick={copyAll}
          disabled={value.length === 0}
          className={buttonStyles({ variant: "secondary", size: "sm", className: "h-auto shrink-0" })}
        >
          <Icon name={copied ? "check" : "copy"} className="size-3.5" />
          {copied ? "Kopyalandı" : "Tümünü kopyala"}
        </button>
      </div>

      <p className={cn("text-xs text-muted", value.length > HASHTAG_LIMIT && "text-[#a2452f]")}>
        {value.length} / {HASHTAG_LIMIT} hashtag · Boşluk, virgül veya Enter ile ekle; yapıştırınca hepsi eklenir.
      </p>
    </div>
  );
}
