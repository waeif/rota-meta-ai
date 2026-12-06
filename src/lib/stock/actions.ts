"use server";

import { hasPermission } from "@/lib/auth/session";
import {
  STOCK_MAX_PAGE,
  loadOpenverseImage,
  normalizeStockQuery,
  searchOpenverse,
  stockErrorMessage,
  type StockImage,
} from "./openverse";

export type StockSearchActionResult = { images?: StockImage[]; hasMore?: boolean; error?: string };
export type StockPickActionResult = { fullUrl?: string; previewUrl?: string; credit?: string; error?: string };

/** İçerik Stüdyosu'nda Openverse'te CC lisanslı görsel arar. */
export async function searchStockImages(query: string, page = 1): Promise<StockSearchActionResult> {
  if (!(await hasPermission("content.create"))) return { error: "Stok görsel aramak için yetkin yok." };
  const safePage = Math.min(STOCK_MAX_PAGE, Math.max(1, Math.trunc(Number(page)) || 1));
  try {
    const result = await searchOpenverse(normalizeStockQuery(query), safePage);
    return { images: result.images, hasMore: result.hasMore };
  } catch (error) {
    return { error: stockErrorMessage(error) };
  }
}

/** Seçilen stok görselin lisansını doğrular; görsel adresini ve atıf metnini döner. */
export async function pickStockImage(id: string): Promise<StockPickActionResult> {
  if (!(await hasPermission("content.create"))) return { error: "Stok görsel eklemek için yetkin yok." };
  try {
    const result = await loadOpenverseImage(String(id ?? ""));
    return result;
  } catch (error) {
    return { error: stockErrorMessage(error) };
  }
}
