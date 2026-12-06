"use client";

import Image from "next/image";
import { useState, useTransition, type FormEvent } from "react";
import { cn } from "@/lib/cn";
import { pickStockImage, searchStockImages } from "@/lib/stock/actions";
import type { StockImage } from "@/lib/stock/openverse";
import { buttonStyles } from "@/components/ui/button";
import { inputStyles } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { readDesignImage } from "./download-slide";

const OPENVERSE_ORIGIN = "https://api.openverse.org";
const MAX_DOWNLOAD_BYTES = 15 * 1024 * 1024;

/** Yalnızca Openverse önizleme adresinden, makul boyuttaki görselleri indirir. */
async function downloadImage(url: string) {
  if (new URL(url).origin !== OPENVERSE_ORIGIN) return null;
  try {
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20_000) });
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!blob.type.startsWith("image/") || blob.size === 0 || blob.size > MAX_DOWNLOAD_BYTES) return null;
    return blob;
  } catch {
    return null;
  }
}

type StockImagePickerProps = {
  onPick: (src: string, credit: string) => void;
  onClose: () => void;
};

/** Openverse'te CC lisanslı görsel arar; seçileni kayda uygun JPEG'e çevirip döner. */
export function StockImagePicker({ onPick, onClose }: StockImagePickerProps) {
  const [query, setQuery] = useState("");
  const [searched, setSearched] = useState("");
  const [images, setImages] = useState<StockImage[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickingId, setPickingId] = useState<string | null>(null);
  const [searching, startSearch] = useTransition();

  function runSearch(term: string, nextPage: number) {
    setError(null);
    startSearch(async () => {
      const result = await searchStockImages(term, nextPage);
      if (result.error) {
        setError(result.error);
        return;
      }
      const found = result.images ?? [];
      setSearched(term);
      setPage(nextPage);
      setHasMore(result.hasMore === true);
      setImages((current) => {
        if (nextPage === 1) return found;
        const seen = new Set(current.map((item) => item.id));
        return [...current, ...found.filter((item) => !seen.has(item.id))];
      });
    });
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const term = query.trim();
    if (term.length < 2) {
      setError("Aramak için en az 2 karakter yaz.");
      return;
    }
    runSearch(term, 1);
  }

  async function choose(image: StockImage) {
    if (pickingId) return;
    setPickingId(image.id);
    setError(null);
    try {
      const result = await pickStockImage(image.id);
      if (result.error || !result.fullUrl || !result.previewUrl) throw new Error(result.error ?? "Görsel eklenemedi.");
      const blob = (await downloadImage(result.fullUrl)) ?? (await downloadImage(result.previewUrl));
      if (!blob) throw new Error("Görsel indirilemedi. Başka bir görsel dene.");
      const src = await readDesignImage(blob);
      onPick(src, result.credit ?? "");
    } catch (pickError) {
      setError(pickError instanceof Error ? pickError.message : "Görsel eklenemedi. Başka bir görsel dene.");
    } finally {
      setPickingId(null);
    }
  }

  return (
    <section aria-label="Stok görsel" className="space-y-3 rounded-lg border border-line bg-background p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-ink">Stok görsel</p>
          <p className="text-xs text-muted">
            Openverse&apos;teki ücretsiz, değiştirilerek kullanılabilen CC lisanslı görseller. Atıf açıklamaya otomatik eklenir.
          </p>
        </div>
        <button type="button" onClick={onClose} className={buttonStyles({ variant: "ghost", size: "sm" })}>
          Kapat
        </button>
      </div>

      <form onSubmit={onSubmit} className="flex gap-2" role="search">
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value.slice(0, 80))}
          placeholder="Örn. career, office, conference"
          aria-label="Stok görsel ara"
          className={cn(inputStyles, "h-8 text-xs")}
        />
        <button type="submit" disabled={searching} className={buttonStyles({ variant: "secondary", size: "sm" })}>
          <Icon name="search" className="size-3.5" />
          {searching && page === 1 ? "Aranıyor…" : "Ara"}
        </button>
      </form>
      <p className="text-[11px] text-muted">İngilizce aramalar çok daha fazla sonuç verir.</p>

      {error && (
        <p role="alert" className="rounded-md border border-[#a2452f]/20 bg-[#f7e6e1] px-3 py-2 text-xs text-[#a2452f]">
          {error}
        </p>
      )}

      {searched && images.length === 0 && !searching && !error && (
        <p className="text-xs text-muted">“{searched}” için uygun lisanslı görsel bulunamadı. Başka bir kelime dene.</p>
      )}

      {images.length > 0 && (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {images.map((image) => {
            const busy = pickingId === image.id;
            return (
              <li key={image.id}>
                <button
                  type="button"
                  onClick={() => void choose(image)}
                  disabled={pickingId !== null}
                  aria-label={`${image.title}, ${image.creator}, ${image.license} görselini ekle`}
                  className="group block w-full text-left disabled:cursor-wait"
                >
                  <span className="relative block aspect-square overflow-hidden rounded-md border border-line bg-subtle">
                    <Image
                      src={image.thumbnail}
                      alt=""
                      fill
                      unoptimized
                      loading="lazy"
                      className={cn("object-cover transition-opacity group-hover:opacity-85", busy && "opacity-50")}
                    />
                    {busy && (
                      <span className="absolute inset-0 grid place-items-center text-[11px] font-medium text-ink">
                        Ekleniyor…
                      </span>
                    )}
                  </span>
                  <span className="mt-1 block truncate text-[11px] text-ink">{image.title}</span>
                  <span className="block truncate text-[10px] text-muted">
                    {image.creator} · {image.license}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {hasMore && images.length > 0 && (
        <button
          type="button"
          onClick={() => runSearch(searched, page + 1)}
          disabled={searching}
          className={buttonStyles({ variant: "secondary", size: "sm" })}
        >
          {searching ? "Yükleniyor…" : "Daha fazla göster"}
        </button>
      )}
    </section>
  );
}
