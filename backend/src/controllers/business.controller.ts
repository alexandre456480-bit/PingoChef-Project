import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { supabaseAdmin, createUserClient, isSupabaseConfigured } from '../config/supabase';
import { localDb, isDemoMode } from '../config/localDb';
import { orderSettingsSchema } from '../utils/order-settings';
import { socialLinksSchema } from '../utils/social-links';
import { templateRequiresPaidPlan } from '../constants/menu-template';
import { captureDemoPublication } from '../services/published-menu.service';

export const publishBusinessMenuController = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.businessId || !req.userId) return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED' } });
    if (isDemoMode()) {
      if (templateRequiresPaidPlan(localDb.designSettings[req.businessId]?.template_key))
        return res.status(403).json({ success: false, error: { code: 'THEMATIC_TEMPLATE_REQUIRES_PLAN', requiredPlan: 'BASIC' } });
      const hasProduct = localDb.items.some(item => item.business_id === req.businessId);
      if (!hasProduct) return res.status(400).json({ success: false, error: { code: 'MENU_NEEDS_PRODUCT' } });
      const business = localDb.businesses.find(row => row.id === req.businessId && row.owner_user_id === req.userId && row.status === 'ACTIVE');
      if (!business) return res.status(403).json({ success: false, error: { code: 'ACCOUNT_NOT_ACTIVE' } });
      business.is_published = true;
      captureDemoPublication(business.id);
      return res.json({ success: true, data: { published: true } });
    }
    if (!isSupabaseConfigured) return res.status(503).json({ success: false, error: { code: 'SERVICE_UNAVAILABLE' } });
    const { data, error } = await supabaseAdmin.rpc('publish_business_menu', {
      p_business_id: req.businessId, p_owner_id: req.userId
    });
    if (error) {
      if (error.code === '23505' && error.message.includes('published_menus_slug_key'))
        return res.status(409).json({ success: false, error: { code: 'PUBLIC_MENU_SLUG_TAKEN' } });
      if (String(error.message).includes('THEMATIC_TEMPLATE_REQUIRES_PLAN'))
        return res.status(403).json({ success: false, error: { code: 'THEMATIC_TEMPLATE_REQUIRES_PLAN', requiredPlan: 'BASIC',
          message: 'Publique este template com o Basic ou superior. Sua personalização continua disponível no preview.' } });
      if (String(error.message).includes('Menu needs a product'))
        return res.status(400).json({ success: false, error: { code: 'MENU_NEEDS_PRODUCT' } });
      if (error.message === 'MENU_PUBLICATION_PLAN_LIMIT')
        return res.status(409).json({ success: false, error: { code: 'MENU_PUBLICATION_PLAN_LIMIT' } });
      throw error;
    }
    return data ? res.status(200).json({ success: true, data: { published: true } })
      : res.status(403).json({ success: false, error: { code: 'ACCOUNT_NOT_ACTIVE' } });
  } catch (error) { next(error); }
};

export const unpublishBusinessMenuController = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    if (!req.businessId || !req.userId) return res.status(401).json({ success: false, error: { code: 'UNAUTHORIZED' } });
    let allowed: boolean;
    if (isDemoMode()) {
      const business = localDb.businesses.find(row => row.id === req.businessId && row.owner_user_id === req.userId && row.status === 'ACTIVE');
      allowed = Boolean(business);
      if (business) business.is_published = false;
    } else {
      if (!isSupabaseConfigured) return res.status(503).json({ success: false, error: { code: 'SERVICE_UNAVAILABLE' } });
      const { data, error } = await supabaseAdmin.rpc('unpublish_business_menu', {
        p_business_id: req.businessId, p_owner_id: req.userId,
      });
      if (error) throw error;
      allowed = data === true;
    }
    if (!allowed) return res.status(403).json({ success: false, error: { code: 'ACCOUNT_NOT_ACTIVE' } });
    return res.json({ success: true, data: { published: false } });
  } catch (error) { next(error); }
};

const hexColorSchema = z
  .string()
  .trim()
  .refine(val => !val || /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3}|[A-Fa-f0-9]{8})$/.test(val), 'Cor hexadecimal inválida')
  .optional()
  .nullable();

// Validação estrita contra XSS e sobrecarga de payload
const sanitizeText = (str?: string | null): string => {
  if (!str) return '';
  return str.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '').trim();
};

const updateBusinessSchema = z.object({
  name: z.string().trim().min(1, 'O nome do estabelecimento é obrigatório.').max(100, 'Nome deve ter no máximo 100 caracteres.'),
  slug: z
    .string()
    .trim()
    .min(2, 'Slug deve conter ao menos 2 caracteres.')
    .max(50, 'Slug deve conter no máximo 50 caracteres.')
    .regex(/^[a-z0-9-]+$/, 'Slug inválido. Utilize apenas letras minúsculas, números e hífens.'),
  description: z.string().trim().max(500, 'Descrição não pode ultrapassar 500 caracteres.').optional().nullable(),
  logo_url: z.string().trim().optional().nullable(),
  welcome_bg_type: z.enum(['image', 'color']).default('image'),
  welcome_bg_image: z.string().trim().optional().nullable(),
  welcome_bg_color: hexColorSchema.optional().nullable(),
  welcome_bg_accent_color: z.string().trim().regex(/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i).nullable().optional(),
  phone: z.string().trim().max(30).optional().nullable(),
  whatsapp: z.string().trim().max(30).optional().nullable(),
  social_links: socialLinksSchema.optional(),
  order_settings: orderSettingsSchema.optional()
}).strict();

/**
 * Consulta os dados do estabelecimento do usuário autenticado
 */
export const getBusinessController = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const businessId = req.businessId;
    if (!businessId) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Estabelecimento não identificado.',
          timestamp: new Date().toISOString()
        }
      });
    }

    if (isSupabaseConfigured) {
      const client = req.accessToken ? createUserClient(req.accessToken) : supabaseAdmin;
      const { data, error } = await client
        .from('businesses')
        .select('id, owner_user_id, name, slug, description, logo_url, cover_image_url, welcome_bg_type, welcome_bg_image, welcome_bg_color,welcome_bg_accent_color, status, phone, whatsapp, social_links, order_settings, created_at, updated_at')
        .eq('id', businessId)
        .maybeSingle();

      if (error) {
        console.error('[Business Audit]', { event: 'business_query_failed' });
        return res.status(500).json({
          success: false,
          error: {
            code: 'DATABASE_ERROR',
            message: 'Erro ao consultar dados do estabelecimento.',
            timestamp: new Date().toISOString()
          }
        });
      }

      if (!data) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: 'Estabelecimento não encontrado.',
            timestamp: new Date().toISOString()
          }
        });
      }

      return res.status(200).json({
        success: true,
        data
      });
    }

    // Modo Demonstração (localDb)
    if (!isDemoMode()) {
      return res.status(503).json({
        success: false,
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'Banco de dados não disponível.',
          timestamp: new Date().toISOString()
        }
      });
    }

    const localBiz = localDb.businesses.find(b => b.id === businessId);
    if (!localBiz) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Estabelecimento não encontrado no modo demonstração.',
          timestamp: new Date().toISOString()
        }
      });
    }

    return res.status(200).json({
      success: true,
      data: localBiz
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Atualiza os dados do estabelecimento, incluindo logo, nome, descrição e background da welcome page
 */
export const updateBusinessController = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const businessId = req.businessId;
    const userId = req.userId;

    if (!businessId) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Sessão inválida ou estabelecimento não identificado.',
          timestamp: new Date().toISOString()
        }
      });
    }

    // Validação de schema com Zod
    const validated = updateBusinessSchema.parse(req.body);

    const sanitizedName = sanitizeText(validated.name);
    const sanitizedDesc = sanitizeText(validated.description);
    const sanitizedSlug = validated.slug.toLowerCase();

    if (isSupabaseConfigured) {
      const client = req.accessToken ? createUserClient(req.accessToken) : supabaseAdmin;

      // 1. Verificar se o slug já está em uso por outro estabelecimento
      const { data: existingSlug, error: slugErr } = await client
        .from('businesses')
        .select('id')
        .eq('slug', sanitizedSlug)
        .neq('id', businessId)
        .maybeSingle();

      if (slugErr) {
        console.error('[Business Audit]', { event: 'business_slug_check_failed' });
      }

      if (existingSlug) {
        return res.status(409).json({
          success: false,
          error: {
            code: 'SLUG_ALREADY_EXISTS',
            message: 'Este slug de URL pública já está sendo utilizado por outro estabelecimento.',
            timestamp: new Date().toISOString()
          }
        });
      }

      // 2. Atualizar dados no Supabase
      const updatePayload: any = {
        name: sanitizedName,
        slug: sanitizedSlug,
        description: sanitizedDesc || null,
        logo_url: validated.logo_url || null,
        cover_image_url: validated.welcome_bg_type === 'image' && validated.welcome_bg_image ? validated.welcome_bg_image : undefined,
        welcome_bg_type: validated.welcome_bg_type,
        welcome_bg_image: validated.welcome_bg_image || null,
        welcome_bg_color: validated.welcome_bg_color || '#0F0F12',
        ...(validated.welcome_bg_accent_color !== undefined ? { welcome_bg_accent_color: validated.welcome_bg_accent_color } : {}),
        phone: validated.phone || null,
        whatsapp: validated.whatsapp || null,
        ...(validated.order_settings !== undefined ? { order_settings: validated.order_settings } : {}),
        ...(validated.social_links !== undefined ? { social_links: validated.social_links } : {}),
        updated_at: new Date().toISOString()
      };

      let query = client
        .from('businesses')
        .update(updatePayload)
        .eq('id', businessId);

      // Controle de integridade anti-IDOR adicional se houver userId identificado
      if (userId) {
        query = query.eq('owner_user_id', userId);
      }

      const { data: updated, error: updateErr } = await query.select().maybeSingle();

      if (updateErr) {
        console.error('[Business Audit]', { event: 'business_update_failed' });
        return res.status(500).json({
          success: false,
          error: {
            code: 'UPDATE_FAILED',
            message: 'Falha ao salvar as informações da empresa.',
            timestamp: new Date().toISOString()
          }
        });
      }

      return res.status(200).json({
        success: true,
        data: updated || { id: businessId, ...updatePayload }
      });
    }

    // Modo Demonstração (localDb)
    if (!isDemoMode()) {
      return res.status(503).json({
        success: false,
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'Banco de dados não configurado.',
          timestamp: new Date().toISOString()
        }
      });
    }

    const bizIndex = localDb.businesses.findIndex(b => b.id === businessId);
    if (bizIndex === -1) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Estabelecimento não encontrado no banco local.',
          timestamp: new Date().toISOString()
        }
      });
    }

    // Verificar slug em memória
    const slugConflict = localDb.businesses.find(b => b.slug === sanitizedSlug && b.id !== businessId);
    if (slugConflict) {
      return res.status(409).json({
        success: false,
        error: {
          code: 'SLUG_ALREADY_EXISTS',
          message: 'Este slug de URL pública já está sendo utilizado por outro estabelecimento.',
          timestamp: new Date().toISOString()
        }
      });
    }

    // Atualiza o objeto no banco local
    const current = localDb.businesses[bizIndex];
    const updatedBiz = {
      ...current,
      name: sanitizedName,
      slug: sanitizedSlug,
      description: sanitizedDesc || null,
      logo_url: validated.logo_url ?? current.logo_url,
      cover_image_url: validated.welcome_bg_type === 'image' && validated.welcome_bg_image ? validated.welcome_bg_image : current.cover_image_url,
      welcome_bg_type: validated.welcome_bg_type,
      welcome_bg_image: validated.welcome_bg_image ?? current.welcome_bg_image,
      welcome_bg_color: validated.welcome_bg_color ?? current.welcome_bg_color ?? '#0F0F12',
      ...(validated.welcome_bg_accent_color !== undefined ? { welcome_bg_accent_color: validated.welcome_bg_accent_color } : {}),
      phone: validated.phone ?? current.phone,
      whatsapp: validated.whatsapp ?? current.whatsapp,
      ...(validated.order_settings !== undefined ? { order_settings: validated.order_settings } : {}),
      ...(validated.social_links !== undefined ? { social_links: validated.social_links } : {})
    };

    localDb.businesses[bizIndex] = updatedBiz;

    return res.status(200).json({
      success: true,
      data: updatedBiz
    });
  } catch (error) {
    next(error);
  }
};
