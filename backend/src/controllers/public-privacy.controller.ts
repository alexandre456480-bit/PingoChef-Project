import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { businessEligibility } from '../services/business-eligibility.service';
import { ownerError, ownerOrigins } from '../services/owner-session.service';
import { isDemoMode } from '../config/localDb';

const version = '2';
const maxAge = 180 * 86_400_000;
const slugSchema = z.string().regex(/^[a-z0-9][a-z0-9-]{0,99}$/);
const choiceSchema = z.object({ statistics: z.boolean(), privacySignal: z.boolean().optional() }).strict();
const cookieName = 'pc_menu_privacy';

export function hasPrivacySignal(req: Request): boolean {
  return req.get('dnt') === '1' || req.get('sec-gpc') === '1';
}

function key(): string | undefined {
  const key = process.env.PUBLIC_PRIVACY_SECRET || process.env.OWNER_SESSION_ENCRYPTION_KEY;
  return key && key.length >= 32 ? key : isDemoMode() ? 'pingochef-local-demo-privacy-key' : undefined;
}

function signature(payload: string, slug: string, businessId: string, secret: string): string {
  return createHmac('sha256', secret).update(`public-menu-privacy:${slug}:${businessId}:${payload}`).digest('hex');
}

function readChoice(req: Request, slug: string, businessId: string) {
  const secret = key();
  const values = (req.get('cookie') ?? '').split(';').map(value => value.trim())
    .filter(value => value.startsWith(cookieName + '='));
  if (!secret || values.length !== 1) return null;
  const raw = values[0].slice(cookieName.length + 1);
  const match = /^(\d+)\.([01])\.(\d{13})\.([a-f0-9]{64})$/.exec(raw);
  if (!match || match[1] !== version) return null;
  const expiresAt = Number(match[3]);
  if (expiresAt <= Date.now()) return null;
  const expected = signature(raw.slice(0, -65), slug, businessId, secret);
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(match[4]))) return null;
  return { statistics: match[2] === '1' && !hasPrivacySignal(req), expiresAt };
}

export function hasStatisticsConsent(req: Request, slug: string, businessId: string): boolean {
  return readChoice(req, slug, businessId)?.statistics === true;
}

export async function publicPrivacy(req: Request, res: Response) {
  const slug = slugSchema.parse(req.params.slug);
  const origin = req.get('origin');
  if ((origin && !ownerOrigins().includes(origin)) || req.get('sec-fetch-site') === 'cross-site' ||
      (req.method === 'POST' && (!origin || !req.is('application/json')))) {
    throw ownerError(403, 'PRIVACY_ORIGIN_FORBIDDEN');
  }
  const business = await businessEligibility.findPublicBusinessBySlug(slug);
  if (!business) throw ownerError(404, 'PRIVACY_MENU_UNAVAILABLE');
  if (req.method === 'GET') return res.json({ data: readChoice(req, slug, business.id) });

  const choice = choiceSchema.parse(req.body);
  const secret = key();
  if (!secret) throw ownerError(503, 'PRIVACY_SERVICE_UNAVAILABLE');
  const statistics = choice.statistics && !choice.privacySignal && !hasPrivacySignal(req);
  const expiresAt = Date.now() + maxAge;
  const payload = `${version}.${Number(statistics)}.${expiresAt}`;
  res.cookie(cookieName, `${payload}.${signature(payload, slug, business.id, secret)}`, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict',
    path: `/api/v1/public/menu/${slug}`, maxAge,
  });
  return res.json({ data: { statistics, expiresAt } });
}
