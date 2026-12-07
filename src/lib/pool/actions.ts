"use server";

import { randomUUID } from "node:crypto";
import { can } from "@/lib/auth/roles";
import { requireMember } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { POOL_LABEL_LIMIT, POOL_MAX_DATA, POOL_MAX_IMAGES, type PoolImage, type PoolListResult } from "./types";

const BUCKET = "club-images";
const FOLDER = "havuz";
const SIGNED_URL_SECONDS = 60 * 30;
const PATH_PATTERN = /^havuz\/[0-9a-f-]{36}--[a-z0-9-]{0,40}\.(jpg|png)$/;

const turkish: Record<string, string> = {
  ç: "c",
  ğ: "g",
  ı: "i",
  ö: "o",
  ş: "s",
  ü: "u",
};

function slugify(label: string) {
  return label
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğıöşü]/g, (letter) => turkish[letter] ?? letter)
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, POOL_LABEL_LIMIT);
}

function labelOf(name: string) {
  const slug = name.replace(/^[0-9a-f-]{36}--/, "").replace(/\.(jpg|png)$/, "");
  return slug ? slug.replace(/-/g, " ") : "Kulüp görseli";
}

function storageError(error: { message?: string; statusCode?: string } | null, fallback: string) {
  const text = `${error?.message ?? ""}`.toLowerCase();
  if (text.includes("bucket not found")) {
    return "Görsel havuzu henüz kurulmamış. 20261207000600_image_pool.sql dosyasını Supabase'de çalıştır.";
  }
  if (text.includes("row-level security") || error?.statusCode === "403") return "Bu işlem için yetkin yok.";
  return fallback;
}

/** Havuzdaki görselleri, tarayıcının indirebileceği kısa süreli imzalı adreslerle listeler. */
export async function listPoolImages(): Promise<PoolListResult> {
  const member = await requireMember();
  const canUpload = can(member.role, "content.create");
  const canDelete = can(member.role, "settings.manage");
  if (!canUpload)
    return {
      images: [],
      canUpload,
      canDelete,
      error: "Görsel havuzunu kullanmak için yetkin yok.",
    };

  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(BUCKET).list(FOLDER, {
    limit: POOL_MAX_IMAGES,
    sortBy: { column: "created_at", order: "desc" },
  });
  if (error)
    return {
      images: [],
      canUpload,
      canDelete,
      error: storageError(error, "Görsel havuzu okunamadı."),
    };

  const files = (data ?? []).filter((file) => PATH_PATTERN.test(`${FOLDER}/${file.name}`));
  if (files.length === 0) return { images: [], canUpload, canDelete };

  const paths = files.map((file) => `${FOLDER}/${file.name}`);
  const signed = await supabase.storage.from(BUCKET).createSignedUrls(paths, SIGNED_URL_SECONDS);
  if (signed.error)
    return {
      images: [],
      canUpload,
      canDelete,
      error: storageError(signed.error, "Görsel havuzu okunamadı."),
    };

  const urls = new Map(
    (signed.data ?? []).flatMap((item) => (item.path && item.signedUrl ? [[item.path, item.signedUrl]] : [])),
  );
  const images = files.flatMap((file): PoolImage[] => {
    const path = `${FOLDER}/${file.name}`;
    const url = urls.get(path);
    return url
      ? [
          {
            path,
            label: labelOf(file.name),
            url,
            createdAt: file.created_at ?? null,
          },
        ]
      : [];
  });
  return { images, canUpload, canDelete };
}

/** Tarayıcıda küçültülmüş görseli (JPG/PNG data URL) havuza yükler. */
export async function uploadPoolImage(dataUrl: string, label: string): Promise<{ ok: boolean; error?: string }> {
  const member = await requireMember();
  if (!can(member.role, "content.create")) return { ok: false, error: "Görsel yüklemek için yetkin yok." };

  const value = String(dataUrl ?? "");
  const match = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(value);
  if (!match || value.length > POOL_MAX_DATA)
    return {
      ok: false,
      error: "Görsel JPG veya PNG olmalı ve çok büyük olmamalı.",
    };

  const extension = match[1] === "png" ? "png" : "jpg";
  const bytes = Buffer.from(match[2], "base64");
  // Dosya imzasını da kontrol et: uzantıya güvenme.
  const isPng = bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const isJpeg = bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  if ((extension === "png" && !isPng) || (extension === "jpg" && !isJpeg)) {
    return { ok: false, error: "Görsel dosyası bozuk görünüyor." };
  }

  const path = `${FOLDER}/${randomUUID()}--${slugify(String(label ?? ""))}.${extension}`;
  const supabase = await createClient();
  const { error } = await supabase.storage.from(BUCKET).upload(path, bytes, {
    contentType: extension === "png" ? "image/png" : "image/jpeg",
    upsert: false,
  });
  if (error)
    return {
      ok: false,
      error: storageError(error, "Görsel yüklenemedi. Tekrar dene."),
    };
  return { ok: true };
}

export async function deletePoolImage(path: string): Promise<{ ok: boolean; error?: string }> {
  const member = await requireMember();
  if (!can(member.role, "settings.manage"))
    return {
      ok: false,
      error: "Havuzdan yalnızca Ana Admin ve Admin silebilir.",
    };
  if (!PATH_PATTERN.test(String(path ?? ""))) return { ok: false, error: "Geçersiz görsel." };

  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error || !data || data.length === 0) return { ok: false, error: storageError(error, "Görsel silinemedi.") };
  return { ok: true };
}
