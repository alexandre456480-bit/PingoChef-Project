import type { RequestHandler } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../config/supabase';
import { adminCookieName } from '../middleware/admin.middleware';
import { ownerError, ownerOrigins } from '../services/owner-session.service';

const marketingTag = z.string().regex(/^(?=.*[a-z])[a-z0-9_-]{1,64}$/).refine(value => !/\d{8,}/.test(value));
const device = z.enum(['mobile', 'tablet', 'desktop']);
const events = z.object({
  name: z.enum(['page_view','unique_visitor','cta_click','scroll_depth','form_view','form_start',
    'form_complete','whatsapp_click','engagement_time']),
  detail: z.string().max(16),
  seq: z.number().int().min(1).max(100000),
  value: z.number().int().min(0).max(3600)
}).strict().refine(event => {
  if (event.name === 'cta_click') return event.value === 0 && ['hero','personalizacao','mobile','final'].includes(event.detail);
  if (event.name === 'scroll_depth') return event.value === 0 && ['25','50','75','100'].includes(event.detail);
  return event.detail === '' && (event.name === 'engagement_time' ? event.value > 0 : event.value === 0);
});
const batch = z.object({
  session: z.string().uuid(),
  visitor: z.string().uuid(),
  device,
  source: z.enum(['direct','instagram','facebook','google','tiktok','referral']),
  tags: z.object({
    utm_source: marketingTag.optional(), utm_medium: marketingTag.optional(), utm_campaign: marketingTag.optional(),
    utm_content: marketingTag.optional(), utm_term: marketingTag.optional()
  }).strict(),
  events: z.array(events).min(1).max(16)
}).strict().refine(input =>
  new Set(input.events.map(event => event.name + ':' + event.detail)).size === input.events.length);

export const allowConversionCollection: RequestHandler = (req, res, next) => {
  const site = req.get('Sec-Fetch-Site');
  const origin = req.get('Origin');
  const bot = /bot\b|crawl|spider|headless|preview|^$/i.test(req.get('User-Agent') ?? '');
  const admin = req.headers.cookie?.split(';').some(cookie => cookie.trim().startsWith(adminCookieName() + '='));
  if ((site && site !== 'same-origin') || (!site && (!origin || !ownerOrigins().includes(origin))) ||
    bot || admin || req.get('DNT') === '1' || req.get('Sec-GPC') === '1') {
    res.status(204).end();
    return;
  }
  next();
};

export const recordConversions: RequestHandler = async (req, res, next) => {
  try {
    const input = batch.safeParse(req.body);
    if (!input.success) throw ownerError(400, 'INVALID_CONVERSION_EVENTS');
    const { session, visitor, device, tags, source, events } = input.data;
    const { error } = await supabaseAdmin.rpc('record_conversion_events', {
      p_session: session, p_visitor: visitor, p_device: device, p_source: tags.utm_source || source,
      p_tags: tags, p_events: events
    });
    if (error) throw ownerError(503, 'CONVERSIONS_UNAVAILABLE');
    res.status(204).end();
  } catch (error) { next(error); }
};

const reportQuery = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
  source: marketingTag.optional(),
  campaign: z.union([marketingTag, z.literal('')]).optional(),
  device: device.optional()
}).strict().refine(({ from, to }) => {
  const end = Date.parse(to);
  const range = end - Date.parse(from);
  return range > 0 && range <= 91 * 86400000 && end <= Date.now() + 86400000;
});

export const getConversions: RequestHandler = async (req, res, next) => {
  try {
    const query = reportQuery.safeParse(req.query);
    if (!query.success) throw ownerError(400, 'INVALID_CONVERSION_FILTER');
    const { from, to, source, campaign, device } = query.data;
    const { data, error } = await supabaseAdmin.rpc('conversion_report', {
      p_from: from, p_to: to, p_source: source ?? null, p_campaign: campaign ?? null, p_device: device ?? null
    });
    if (error || !data) throw ownerError(503, 'CONVERSIONS_UNAVAILABLE');
    res.set('Cache-Control', 'no-store').json({ success: true, data });
  } catch (error) { next(error); }
};
