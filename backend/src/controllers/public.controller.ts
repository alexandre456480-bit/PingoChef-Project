import { DEFAULT_MENU_PALETTE } from '../constants/menu-palette';
import { publicOrderSettings } from '../utils/order-settings';
import { publicSocialLinks } from '../utils/social-links';
import { DEFAULT_TEMPLATE_KEY, withoutTemplateBlocks } from '../constants/menu-template';
import { Request, Response, NextFunction } from 'express';
import { createHmac, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { supabaseAdmin, isSupabaseConfigured } from '../config/supabase';
import { localDb, isDemoMode } from '../config/localDb';
import { businessEligibility } from '../services/business-eligibility.service';
import { publicBanners, publicCategoryHeroes, publicCustomConfig, publicImage } from '../services/public-menu-presentation';
import { publicProductRecommendations } from '../services/product-recommendations.service';
import { publicTemplateKey } from '../services/template-entitlement.service';
import { showPingoChefBranding } from '../services/public-menu-branding.service';
import { readPublishedMenu, readPublishedMenuItem } from '../services/published-menu.service';
import { ownerError } from '../services/owner-session.service';
import { hasStatisticsConsent } from './public-privacy.controller';

const slugParamSchema = z.string().trim().regex(/^[a-z0-9-]+$/, 'Slug inválido');

const LIKE_VISITOR_COOKIE = 'pc_like_visitor';
const visitorIdSchema = z.string().uuid();
const demoLikeKeys = new Set<string>();

function boundedEnvInteger(name: string, fallback: number, min: number, max: number): number {
  const parsed = Number(process.env[name] ?? fallback);
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

function readCookie(req: Request, name: string): string | undefined {
  const rawCookie = req.headers.cookie;
  if (!rawCookie) return undefined;

  for (const part of rawCookie.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0 || part.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function getLikeIdentity(req: Request, res: Response, businessId: string): { visitorHash: string; ipHash: string } | null {
  const configuredSecret = process.env.LIKE_HASH_SECRET?.trim();
  if (isSupabaseConfigured && (!configuredSecret || configuredSecret.length < 32)) {
    return null;
  }

  const secret = configuredSecret || 'demo-only-like-hash-secret-not-for-production';
  const existingVisitorId = readCookie(req, LIKE_VISITOR_COOKIE);
  const visitorId = existingVisitorId && visitorIdSchema.safeParse(existingVisitorId).success
    ? existingVisitorId
    : randomUUID();

  if (visitorId !== existingVisitorId) {
    res.cookie(LIKE_VISITOR_COOKIE, visitorId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 365 * 24 * 60 * 60 * 1000,
      path: '/'
    });
  }

  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  const digest = (value: string) => createHmac('sha256', secret).update(value).digest('hex');
  return {
    visitorHash: digest(`visitor:${businessId}:${visitorId}`),
    ipHash: digest(`ip:${businessId}:${clientIp}`)
  };
}

export const getPublicMenuController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const slug = slugParamSchema.parse(req.params.slug);

    if (!isSupabaseConfigured && !isDemoMode()) {
      return res.status(503).json({ success: false, error: { code: 'SERVICE_UNAVAILABLE' } });
    }

    const menu = await readPublishedMenu(slug).catch(() => {
      console.error('[Data Audit]', { event: 'public_menu_query_failed' });
      throw ownerError(503, 'SERVICE_UNAVAILABLE', 'Serviço temporariamente indisponível.');
    });
    if (!menu) {
      return res.status(404).json({
        success: false,
        error: { code: 'BUSINESS_NOT_FOUND', message: 'Estabelecimento não encontrado ou temporariamente inativo.' }
      });
    }

    const { business } = menu;
    const design = menu.design || {
      template_key: DEFAULT_TEMPLATE_KEY, palette: DEFAULT_MENU_PALETTE, home_blocks: [], custom_config: {}
    };
    const categories = menu.categories.map(c => ({
      id: c.id, name: c.name, description: c.description, icon: c.icon_key || c.icon,
      iconType: c.icon_type || '2d', iconKey: c.icon_key || c.icon || null, imageUrl: c.image_url || null,
      displayMode: c.display_mode || 'icon_text_side', displayOrder: c.display_order
    }));
    const visible = new Set(categories.map(category => category.id));
    const subcategories = menu.subcategories.filter(s => visible.has(s.category_id)).map(s => ({
      id: s.id, categoryId: s.category_id, name: s.name, displayOrder: s.display_order
    }));

    const mediaByItem = new Map<string, Record<string, unknown>[]>();
    for (const media of menu.media) {
      if (media.media_type !== 'image') continue;
      const list = mediaByItem.get(media.menu_item_id) ?? [];
      list.push({
        id: media.id, mediaType: media.media_type, source: media.source, position: media.position,
        durationSeconds: media.duration_seconds === null ? null : Number(media.duration_seconds),
        aspectRatio: media.aspect_ratio
      });
      mediaByItem.set(media.menu_item_id, list);
    }
    const items = menu.items.filter(i => visible.has(i.category_id)).map(i => ({
      id: i.id, categoryId: i.category_id, subcategoryId: i.subcategory_id || null,
      name: i.name, description: i.description, price: Number(i.price),
      promotionalPrice: i.promotional_price ? Number(i.promotional_price) : null,
      imageUrl: i.image_url || null,
      isHighlighted: (i.highlight_type && i.highlight_type !== 'none') || Boolean(i.is_highlighted),
      highlightType: i.highlight_type || (i.is_highlighted ? 'chef' : 'none'),
      showPrice: i.show_price !== false, flavors: i.flavors || [],
      likesCount: Number(i.likes_count || 0), displayOrder: i.display_order ?? 0,
      media: mediaByItem.get(i.id) ?? []
    }));

    // Headers de segurança e anti-cache
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    // Garantir blocos padrão caso ausentes
    const existingBlocks: any[] = Array.isArray(design.home_blocks) ? withoutTemplateBlocks(design.home_blocks) : [];
    const existingTypes = new Set(existingBlocks.map(b => b.type));
    const defaultBlocks = [
      { id: 'block_hero', type: 'hero', label: 'Hero / Capa', enabled: true, position: 0 },
      { id: 'block_categories', type: 'categories', label: 'Categorias', enabled: true, position: 1 },
      { id: 'block_promotion', type: 'promotion', label: 'Promoções', enabled: true, position: 2 },
      { id: 'block_most_liked', type: 'most_liked', label: 'Mais Curtidos', enabled: true, position: 3 },
      { id: 'block_featured', type: 'featured_product', label: 'Especial da Casa', enabled: true, position: 4 },
      { id: 'block_combos', type: 'combo', label: 'Combos Especiais', enabled: true, position: 5 },
      { id: 'block_best_sellers', type: 'best_seller', label: 'Mais Vendidos', enabled: true, position: 6 }
    ];
    let mergedBlocks = [...existingBlocks];
    defaultBlocks.forEach(defB => {
      if (!existingTypes.has(defB.type)) {
        mergedBlocks.push({ ...defB, position: mergedBlocks.length });
      }
    });

    const cartRecommendationsEnabled = design.custom_config?.cart_recommendations_enabled === true
      && design.custom_config?.enable_cart !== false;
    const productRecommendations = cartRecommendationsEnabled
      ? publicProductRecommendations(menu.recommendations, items, categories) : [];
    const [templateKey, showBranding] = await Promise.all([
      publicTemplateKey(business.id, design.template_key, menu.allow_paid_template),
      typeof menu.remove_branding === 'boolean' ? !menu.remove_branding : showPingoChefBranding(business.id)
    ]);
    const coverImage = publicImage(business.cover_image_url);
    const welcomeImage = business.welcome_bg_image === business.cover_image_url
      ? coverImage : publicImage(business.welcome_bg_image);
    return res.status(200).json({
      success: true,
      data: {
        business: {
          name: business.name,
          slug: business.slug,
          description: business.description || '',
          logoUrl: publicImage(business.logo_url) || '',
          coverImageUrl: coverImage || welcomeImage || '',
          welcomeBgType: business.welcome_bg_type || 'image',
          welcomeBgImage: welcomeImage || coverImage || '',
          welcomeBgColor: business.welcome_bg_color || '#0F0F12',
          welcomeBgAccentColor: business.welcome_bg_accent_color || null,
          phone: business.phone || null,
          whatsapp: business.whatsapp || null,
          socialLinks: publicSocialLinks(business.social_links),
          orderSettings: publicOrderSettings(business.order_settings)
        },
        design: {
          templateKey,
          palette: design.palette,
          fontPair: design.font_pair || 'modern_clean',
          fontHeading: design.font_heading || 'Outfit',
          fontBody: design.font_body || 'Inter',
          categoryStyle: design.category_style || 'icon_name',
          homeBlocks: mergedBlocks,
          heroBanners: publicBanners(design.custom_config?.hero_banners || design.hero_banners),
          heroScope: design.custom_config?.hero_scope || 'all',
          categoryHeroConfigs: publicCategoryHeroes(design.custom_config?.category_hero_configs || design.category_hero_configs),
          customConfig: publicCustomConfig(design.custom_config, templateKey)
        },
        categories: categories.map(category => ({...category, imageUrl: publicImage(category.imageUrl)})),
        subcategories,
        cartRecommendationsEnabled,
        showPingoChefBranding: showBranding,
        productRecommendations,
        items: items.map(item => ({...item, imageUrl: publicImage(item.imageUrl)}))
      }
    });
  } catch (error) {
    next(error);
  }
};

export const likeItemController = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const slug = slugParamSchema.parse(req.params.slug);
    const itemId = z.string().trim().min(1).parse(req.params.itemId);

    let businessId: string | null = null;

    if (isSupabaseConfigured) {
      let data: { id: string } | null;
      try {
        data = await businessEligibility.findPublicBusinessBySlug(slug);
      } catch {
        return res.status(503).json({
          success: false,
          error: { code: 'SERVICE_UNAVAILABLE', message: 'Serviço temporariamente indisponível.', timestamp: new Date().toISOString() }
        });
      }

      if (data) {
        businessId = data.id;
      }
    } else {
      if (!isDemoMode()) {
        return res.status(503).json({
          success: false,
          error: { code: 'SERVICE_UNAVAILABLE', message: 'Banco de dados principal não está configurado.', timestamp: new Date().toISOString() }
        });
      }
      const localBiz = await businessEligibility.findPublicBusinessBySlug(slug);
      if (localBiz) {
        businessId = localBiz.id;
      }
    }

    if (!businessId) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'BUSINESS_NOT_FOUND',
          message: 'Estabelecimento não encontrado.',
          timestamp: new Date().toISOString()
        }
      });
    }

    const publishedItem = isDemoMode() || z.string().uuid().safeParse(itemId).success
      ? await readPublishedMenuItem(businessId, itemId) : null;
    if (!publishedItem) {
      return res.status(404).json({ success: false, error: { code: 'ITEM_NOT_FOUND', message: 'Item não encontrado.' } });
    }
    if (!publishedItem.likesEnabled) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FEATURE_DISABLED',
          message: 'O sistema de curtidas foi desativado por este estabelecimento.',
          timestamp: new Date().toISOString()
        }
      });
    }

    const identity = getLikeIdentity(req, res, businessId);
    if (!identity) {
      console.error('[Security Audit]', {
        event: 'like_hash_secret_missing',
        requestId: res.locals?.requestId
      });
      return res.status(503).json({
        success: false,
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'Serviço de curtidas temporariamente indisponível.',
          timestamp: new Date().toISOString()
        }
      });
    }

    let newLikes = 0;
    let created = false;

    if (isSupabaseConfigured) {
      const statistics = req.get('x-pc-essential-only') !== '1' && process.env.ANALYTICS_COLLECTION_ENABLED !== 'false' &&
        hasStatisticsConsent(req, slug, businessId);
      const { data: rpcResult, error: rpcError } = await supabaseAdmin.rpc(
        statistics ? 'register_anonymous_like_with_statistics' : 'register_anonymous_like', {
        p_item_id: itemId,
        p_business_id: businessId,
        p_visitor_hash: identity.visitorHash,
        p_ip_hash: identity.ipHash,
        p_ip_limit: boundedEnvInteger('LIKE_IP_RATE_LIMIT', 30, 1, 500),
        p_window_seconds: boundedEnvInteger('LIKE_IP_RATE_WINDOW_SECONDS', 3600, 60, 86400)
      });

      if (rpcError) {
        console.error('[Data Audit]', {
          event: 'anonymous_like_registration_failed',
          requestId: res.locals?.requestId
        });
        return res.status(503).json({
          success: false,
          error: {
            code: 'SERVICE_UNAVAILABLE',
            message: 'Não foi possível registrar a curtida agora.',
            timestamp: new Date().toISOString()
          }
        });
      }

      const rpcRow = Array.isArray(rpcResult) ? rpcResult[0] : rpcResult;
      if (!rpcRow || rpcRow.denial_code === 'ITEM_NOT_FOUND') {
        return res.status(404).json({
          success: false,
          error: { code: 'ITEM_NOT_FOUND', message: 'Item não encontrado.', timestamp: new Date().toISOString() }
        });
      }
      if (rpcRow.denial_code === 'LIKE_RATE_LIMITED') {
        return res.status(429).json({
          success: false,
          error: {
            code: 'LIKE_RATE_LIMITED',
            message: 'Limite de curtidas atingido. Aguarde antes de tentar novamente.',
            timestamp: new Date().toISOString()
          }
        });
      }

      newLikes = Number(rpcRow.likes_count) || 0;
      created = rpcRow.created === true;
    } else {
      const localItem = localDb.items.find(i => i.id === itemId && i.business_id === businessId);
      if (!localItem) {
        return res.status(404).json({
          success: false,
          error: { code: 'ITEM_NOT_FOUND', message: 'Item não encontrado no catálogo.', timestamp: new Date().toISOString() }
        });
      }
      const demoLikeKey = `${businessId}:${itemId}:${identity.visitorHash}`;
      if (!demoLikeKeys.has(demoLikeKey)) {
        demoLikeKeys.add(demoLikeKey);
        localItem.likes_count = (localItem.likes_count || 0) + 1;
        created = true;
      }
      newLikes = localItem.likes_count || 0;
    }

    return res.status(200).json({
      success: true,
      data: {
        itemId,
        likesCount: newLikes,
        created
      }
    });
  } catch (error) {
    next(error);
  }
};
