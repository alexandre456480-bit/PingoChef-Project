import { isDemoMode, localDb } from '../config/localDb';
import { supabaseAdmin } from '../config/supabase';
import { demoRecommendations, ProductRecommendation } from './product-recommendations.service';
import { menuImageBucket } from './public-menu-images';

interface PublishedMenu {
  business: { id: string; slug: string } & Record<string, any>;
  design: Record<string, any> | null;
  categories: Record<string, any>[];
  subcategories: Record<string, any>[];
  items: Record<string, any>[];
  media: Record<string, any>[];
  recommendations: ProductRecommendation[];
  allow_paid_template?: boolean;
  remove_branding?: boolean;
}
interface PublishedItem {
  name: string;
  likesEnabled: boolean;
  mediaIds: string[];
}

const demoMenus = new Map<string, PublishedMenu>();

function demoDraft(businessId: string): PublishedMenu | null {
  const row = localDb.businesses.find(business => business.id === businessId);
  if (!row) return null;
  const { owner_user_id, status, is_published, ...business } = row;
  const byOrder = (a: { display_order: number }, b: { display_order: number }) => a.display_order - b.display_order;
  const categories = localDb.categories.filter(row => row.business_id === businessId && row.is_active).sort(byOrder);
  const categoryIds = new Set(categories.map(row => row.id));
  const subcategories = localDb.subcategories.filter(row => row.business_id === businessId && categoryIds.has(row.category_id)).sort(byOrder);
  const items = localDb.items.filter(row => row.business_id === businessId && row.is_available && categoryIds.has(row.category_id))
    .sort(byOrder).map(({ likes_count, ...row }) => row);
  return { business, design: localDb.designSettings[businessId] ?? null,
    categories, subcategories, items, media: [], recommendations: demoRecommendations.get(businessId) ?? [] };
}

export function captureDemoPublication(businessId: string) {
  const menu = demoDraft(businessId);
  if (menu) demoMenus.set(businessId, structuredClone(menu));
}

if (isDemoMode()) {
  for (const business of localDb.businesses) {
    if (business.is_published !== false) captureDemoPublication(business.id);
  }
}

export function demoHasUnpublishedChanges(businessId: string) {
  return JSON.stringify(demoMenus.get(businessId) ?? null) !== JSON.stringify(demoDraft(businessId));
}

export async function readPublishedMenu(slug: string): Promise<PublishedMenu | null> {
  if (isDemoMode()) {
    const business = findDemoPublishedBusiness(slug);
    const menu = business && demoMenus.get(business.id);
    if (!menu) return null;
    const likes = new Map(localDb.items.filter(row => row.business_id === menu.business.id).map(row => [row.id, row.likes_count]));
    return { ...menu, items: menu.items.map(row => ({ ...row, likes_count: likes.get(row.id) ?? 0 })) };
  }
  const bucket = menuImageBucket();
  const { data, error } = bucket
    ? await supabaseAdmin.rpc('get_published_menu_with_images', { p_slug: slug, p_bucket: bucket })
    : await supabaseAdmin.rpc('get_published_menu', { p_slug: slug });
  if (error) throw new Error('PUBLIC_MENU_DATABASE_UNAVAILABLE');
  return data;
}

export async function readPublishedMenuItem(businessId: string, itemId: string): Promise<PublishedItem | null> {
  if (isDemoMode()) {
    const menu = demoMenus.get(businessId);
    const item = menu?.items.find(row => row.id === itemId);
    if (!item || !menu || !findDemoPublishedBusiness(menu.business.slug)) return null;
    return { name: item.name, likesEnabled: menu?.design?.custom_config?.enable_likes !== false, mediaIds: [] };
  }
  const { data, error } = await supabaseAdmin.rpc('get_published_menu_item', { p_business_id: businessId, p_item_id: itemId });
  if (error) throw new Error('PUBLIC_MENU_DATABASE_UNAVAILABLE');
  return data;
}

export function findDemoPublishedBusiness(slug: string) {
  const menu = [...demoMenus.values()].find(row => row.business.slug === slug);
  return menu && localDb.businesses.some(row => row.id === menu.business.id && row.status === 'ACTIVE' && row.is_published !== false)
    ? menu.business : null;
}

export function demoPublishedSlug(businessId: string) {
  return demoMenus.get(businessId)?.business.slug ?? null;
}
