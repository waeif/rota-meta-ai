export type PoolImage = {
  path: string;
  label: string;
  url: string;
  createdAt: string | null;
};

export type PoolListResult = {
  images: PoolImage[];
  canUpload: boolean;
  canDelete: boolean;
  error?: string;
};

export const POOL_LABEL_LIMIT = 40;
export const POOL_MAX_IMAGES = 200;
/** Havuza yüklenecek görselin data URL olarak en büyük boyutu (~2,2 MB dosya). */
export const POOL_MAX_DATA = 3_000_000;
