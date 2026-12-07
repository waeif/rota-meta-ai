"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { cn } from "@/lib/cn";
import { deletePoolImage, listPoolImages, uploadPoolImage } from "@/lib/pool/actions";
import { POOL_LABEL_LIMIT, type PoolImage, type PoolListResult } from "@/lib/pool/types";
import { buttonStyles } from "@/components/ui/button";
import { inputStyles } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { readDesignImage, readPoolImage } from "./download-slide";

const MAX_DOWNLOAD_BYTES = 8 * 1024 * 1024;

/** Yalnızca projenin Supabase adresinden imzalı görsel indirir. */
async function downloadPoolImage(url: string) {
  const supabaseOrigin = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://invalid.local").origin;
  if (new URL(url).origin !== supabaseOrigin) return null;
  try {
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!blob.type.startsWith("image/") || blob.size === 0 || blob.size > MAX_DOWNLOAD_BYTES) return null;
    return blob;
  } catch {
    return null;
  }
}

type PoolImagePickerProps = {
  onPick: (src: string) => void;
  onClose: () => void;
};

/** Kulübün kendi görselleri (logo, etkinlik fotoğrafları). Seçilen görsel tasarıma kopyalanır. */
export function PoolImagePicker({ onPick, onClose }: PoolImagePickerProps) {
  const [result, setResult] = useState<PoolListResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyPath, setBusyPath] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [label, setLabel] = useState("");
  const [confirmPath, setConfirmPath] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const next = await listPoolImages();
      setResult(next);
      if (next.error) setError(next.error);
    } catch {
      setError("Görsel havuzu okunamadı.");
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(load, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) {
      setError("Önce bir görsel seç.");
      return;
    }
    setUploading(true);
    setError(null);
    setNotice(null);
    try {
      const data = await readPoolImage(file);
      const response = await uploadPoolImage(data, label || file.name.replace(/\.[^.]+$/, ""));
      if (!response.ok) throw new Error(response.error ?? "Görsel yüklenemedi.");
      setLabel("");
      if (fileRef.current) fileRef.current.value = "";
      setNotice("Görsel havuza eklendi.");
      await load();
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Görsel yüklenemedi.");
    } finally {
      setUploading(false);
    }
  }

  async function choose(image: PoolImage) {
    if (busyPath) return;
    setBusyPath(image.path);
    setError(null);
    try {
      const blob = await downloadPoolImage(image.url);
      if (!blob) throw new Error("Görsel indirilemedi. Havuzu yenileyip tekrar dene.");
      onPick(await readDesignImage(blob));
    } catch (pickError) {
      setError(pickError instanceof Error ? pickError.message : "Görsel eklenemedi.");
    } finally {
      setBusyPath(null);
    }
  }

  async function remove(image: PoolImage) {
    if (busyPath) return;
    // Silme geri alınamaz: ilk tıklama onay ister.
    if (confirmPath !== image.path) {
      setConfirmPath(image.path);
      return;
    }
    setConfirmPath(null);
    setBusyPath(image.path);
    setError(null);
    setNotice(null);
    const response = await deletePoolImage(image.path);
    setBusyPath(null);
    if (!response.ok) {
      setError(response.error ?? "Görsel silinemedi.");
      return;
    }
    setNotice(`“${image.label}” havuzdan silindi.`);
    await load();
  }

  const images = result?.images ?? [];

  return (
    <section aria-label="Kulüp görselleri" className="space-y-3 rounded-lg border border-line bg-background p-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-ink">Kulüp görselleri</p>
          <p className="text-xs text-muted">
            Logo ve kulüp fotoğrafları gibi tekrar kullanılan görseller. Saydam PNG logolar saydamlığını korur.
          </p>
        </div>
        <button type="button" onClick={onClose} className={buttonStyles({ variant: "ghost", size: "sm" })}>
          Kapat
        </button>
      </div>

      {result?.canUpload && (
        <form onSubmit={upload} className="flex flex-wrap items-end gap-2 rounded-md border border-line bg-surface p-2">
          <label className="min-w-40 flex-1">
            <span className="mb-1 block text-[11px] text-muted">Ad (isteğe bağlı)</span>
            <input
              value={label}
              onChange={(event) => setLabel(event.target.value.slice(0, POOL_LABEL_LIMIT))}
              placeholder="Örn. Bartın Üniversitesi logosu"
              className={cn(inputStyles, "h-8 text-xs")}
            />
          </label>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            aria-label="Havuza yüklenecek görsel"
            className="max-w-56 text-xs text-muted file:mr-2 file:rounded-md file:border file:border-line file:bg-subtle file:px-2 file:py-1 file:text-xs file:text-ink"
          />
          <button type="submit" disabled={uploading} className={buttonStyles({ variant: "secondary", size: "sm" })}>
            <Icon name="upload" className="size-3.5" />
            {uploading ? "Yükleniyor…" : "Havuza yükle"}
          </button>
        </form>
      )}

      {error && (
        <p role="alert" className="rounded-md border border-[#a2452f]/20 bg-[#f7e6e1] px-3 py-2 text-xs text-[#a2452f]">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="text-xs text-[#56703f]">
          {notice}
        </p>
      )}

      {result === null ? (
        <p className="text-xs text-muted">Yükleniyor…</p>
      ) : images.length === 0 && !result.error ? (
        <p className="text-xs text-muted">Havuz boş. Kulüp logosunu ya da sık kullandığın bir fotoğrafı yükle.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {images.map((image) => {
            const busy = busyPath === image.path;
            return (
              <li key={image.path} className="space-y-1">
                <button
                  type="button"
                  onClick={() => void choose(image)}
                  disabled={busyPath !== null}
                  aria-label={`${image.label} görselini ekle`}
                  className="group block w-full text-left disabled:cursor-wait"
                >
                  <span
                    className="relative block aspect-square overflow-hidden rounded-md border border-line"
                    style={{
                      backgroundColor: "#F7F4EF",
                      backgroundImage:
                        "linear-gradient(45deg,#ece4da 25%,transparent 25%,transparent 75%,#ece4da 75%),linear-gradient(45deg,#ece4da 25%,transparent 25%,transparent 75%,#ece4da 75%)",
                      backgroundSize: "16px 16px",
                      backgroundPosition: "0 0,8px 8px",
                    }}
                  >
                    <Image
                      src={image.url}
                      alt=""
                      fill
                      unoptimized
                      loading="lazy"
                      className={cn(
                        "object-contain p-1 transition-opacity group-hover:opacity-85",
                        busy && "opacity-50",
                      )}
                    />
                    {busy && (
                      <span className="absolute inset-0 grid place-items-center text-[11px] font-medium text-ink">
                        Bekle…
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-[11px] capitalize text-ink">{image.label}</span>
                </button>
                {result.canDelete && (
                  <button
                    type="button"
                    onClick={() => void remove(image)}
                    disabled={busyPath !== null}
                    className={cn(
                      "text-[10px] hover:text-[#a2452f]",
                      confirmPath === image.path ? "font-medium text-[#a2452f]" : "text-muted",
                    )}
                  >
                    {confirmPath === image.path ? "Kalıcı silinsin mi? Onayla" : "Havuzdan sil"}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
