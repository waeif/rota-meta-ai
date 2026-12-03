"use server";

import { refresh } from "next/cache";
import { hasPermission } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { isNewsCategory } from "./categories";
import { feedErrorMessage, normalizeUrl, resolveFeed, type FeedItem } from "./feed";

const NO_PERMISSION = "Bu işlem için Ana Admin yetkisi gerekir.";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SourceFormValues = {
  name: string;
  siteUrl: string;
  feedUrl: string;
  category: string;
};

export type SourceFormState = {
  status: "idle" | "preview" | "created" | "error";
  message?: string;
  values?: SourceFormValues;
  preview?: { feedUrl: string; items: FeedItem[] };
};

export type SourceActionResult = { error?: string };

function readValues(formData: FormData): SourceFormValues {
  const text = (key: string) => {
    const value = formData.get(key);
    return typeof value === "string" ? value.trim() : "";
  };
  return { name: text("name"), siteUrl: text("siteUrl"), feedUrl: text("feedUrl"), category: text("category") };
}

/** Formdaki "Test et" ve "Kaynağı ekle" butonlarını karşılar. */
export async function submitSource(_prev: SourceFormState, formData: FormData): Promise<SourceFormState> {
  if (!(await hasPermission("news_sources.manage"))) return { status: "error", message: NO_PERMISSION };

  const values = readValues(formData);
  const intent = formData.get("intent") === "create" ? "create" : "test";

  if (!values.siteUrl && !values.feedUrl) {
    return { status: "error", message: "Site adresini veya RSS adresini gir.", values };
  }

  let feed;
  let siteUrl;
  try {
    siteUrl = normalizeUrl(values.siteUrl || values.feedUrl).origin;
    feed = await resolveFeed(values.feedUrl || values.siteUrl);
  } catch (error) {
    return { status: "error", message: feedErrorMessage(error), values };
  }

  const preview = { feedUrl: feed.feedUrl, items: feed.items.slice(0, 3) };
  if (intent === "test") {
    return { status: "preview", values: { ...values, feedUrl: feed.feedUrl }, preview };
  }

  if (!values.name || values.name.length > 80) {
    return { status: "error", message: "Kaynak adı 1–80 karakter olmalı.", values, preview };
  }
  if (!isNewsCategory(values.category)) {
    return { status: "error", message: "Bir kategori seç.", values, preview };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("news_sources").insert({
    name: values.name,
    site_url: siteUrl,
    feed_url: feed.feedUrl,
    category: values.category,
  });

  if (error) {
    const message =
      error.code === "23505"
        ? "Bu RSS adresi zaten kaynaklar arasında."
        : error.code === "42501"
          ? NO_PERMISSION
          : "Kaynak kaydedilemedi. Tekrar dene.";
    return { status: "error", message, values, preview };
  }

  refresh();
  return { status: "created", message: `“${values.name}” kaynaklara eklendi.` };
}

export async function setSourceActive(id: string, isActive: boolean): Promise<SourceActionResult> {
  if (!(await hasPermission("news_sources.manage"))) return { error: NO_PERMISSION };
  if (!UUID_PATTERN.test(id)) return { error: "Geçersiz kaynak." };

  const supabase = await createClient();
  const { error } = await supabase.from("news_sources").update({ is_active: isActive === true }).eq("id", id);
  if (error) return { error: "Kaynak güncellenemedi. Tekrar dene." };

  refresh();
  return {};
}

export async function deleteSource(id: string): Promise<SourceActionResult> {
  if (!(await hasPermission("news_sources.manage"))) return { error: NO_PERMISSION };
  if (!UUID_PATTERN.test(id)) return { error: "Geçersiz kaynak." };

  const supabase = await createClient();
  const { error } = await supabase.from("news_sources").delete().eq("id", id);
  if (error) return { error: "Kaynak silinemedi. Tekrar dene." };

  refresh();
  return {};
}
