import { supabaseAdmin } from '../config/supabase';
import { MENU_IMAGE_MAX_BYTES } from '../constants/menu-images';

const CACHE_MAX_BYTES = 12 * 1024 * 1024;
const CACHE_MAX_ENTRIES = 120;
const cache = new Map<string, Buffer>();
let cachedBytes = 0;

export function menuImageBucket(): string | null {
  const bucket = process.env.PURGE_STORAGE_BUCKET?.trim();
  return process.env.PUBLIC_MENU_STORAGE_ENABLED === 'true' && bucket && /^[\w-]{2,100}$/.test(bucket)
    ? bucket : null;
}

export async function readMenuImage(slug: string, asset: string, width: number): Promise<Buffer | null> {
  const bucket = menuImageBucket();
  if (!bucket) return null;
  const { data: businessId, error } = await supabaseAdmin.rpc('resolve_public_menu_image', {
    p_slug: slug, p_bucket: bucket, p_asset: asset, p_width: width
  });
  if (error) throw new Error('PUBLIC_MENU_IMAGE_GATE_UNAVAILABLE');
  if (!businessId) return null;
  const path = `${businessId}/menu-images-v1/${asset}/${width}.webp`;
  const key = `${bucket}/${path}`;
  const cached = cache.get(key);
  if (cached) {
    cache.delete(key);
    cache.set(key, cached);
    return cached;
  }
  const { data, error: storageError } = await supabaseAdmin.storage.from(bucket).download(path);
  if (storageError || !data || data.size > MENU_IMAGE_MAX_BYTES) {
    throw new Error('PUBLIC_MENU_IMAGE_UNAVAILABLE');
  }
  const bytes = Buffer.from(await data.arrayBuffer());
  // A concurrent request may already have loaded the immutable rendition.
  if (cache.has(key)) return bytes;
  cache.set(key, bytes);
  cachedBytes += bytes.length;
  while (cachedBytes > CACHE_MAX_BYTES || cache.size > CACHE_MAX_ENTRIES) {
    const [oldestKey, oldestBytes] = cache.entries().next().value!;
    cache.delete(oldestKey);
    cachedBytes -= oldestBytes.length;
  }
  return bytes;
}
