import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { getPublicMenuController, likeItemController } from '../controllers/public.controller';
import { apiRouteGroup } from '../middleware/api-telemetry.middleware';
import { collectMenuAnalytics } from '../controllers/menu-analytics.controller';
import { qrService } from '../services/qr.service';
import { z } from 'zod';
import { ownerError } from '../services/owner-session.service';
import { collectPublicVitals } from '../controllers/public-vitals.controller';
import { publicPrivacy } from '../controllers/public-privacy.controller';
import { MENU_IMAGE_HASH } from '../constants/menu-images';
import { readMenuImage } from '../services/public-menu-images';

const router = Router();
// Eligibility and denial responses must never be retained by an intermediary.
router.use((_req,res,next) => { res.setHeader('Cache-Control','no-store'); next(); });
router.get('/qr/:identifier', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  void (async () => {
    if (Object.keys(req.query).length) throw ownerError(400, 'INVALID_QR_QUERY');
    const identifier = z.string().uuid().parse(req.params.identifier);
    return res.json({ success: true, data: await qrService.resolve(identifier) });
  })().catch(next);
});

function boundedEnvInteger(name: string, fallback: number, min: number, max: number): number {
  const parsed = Number(process.env[name] ?? fallback);
  return Number.isSafeInteger(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

const likeLimiter = rateLimit({
  windowMs: boundedEnvInteger('LIKE_RATE_WINDOW_SECONDS', 60, 10, 3600) * 1000,
  limit: boundedEnvInteger('LIKE_RATE_LIMIT', 20, 1, 300),
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    console.warn('[Security Audit]', {
      event: 'like_rate_limit_exceeded',
      requestId: res.locals?.requestId,
      method: req.method,
      routeGroup: apiRouteGroup(req.originalUrl)
    });
    return res.status(429).json({
      success: false,
      error: {
        code: 'LIKE_RATE_LIMITED',
        message: 'Muitas tentativas de curtida. Aguarde um instante.',
        timestamp: new Date().toISOString()
      }
    });
  }
});

// Endpoints abertos sem autenticação para o cardápio público do cliente final
router.get('/menu/:slug', getPublicMenuController as any);
router.get('/menu/:slug/images/:asset/:width.webp', (req, res, next) => {
  const { slug, asset, width } = req.params;
  const pixels = Number(width);
  if (!/^[a-z0-9-]{1,100}$/.test(slug) || !MENU_IMAGE_HASH.test(asset) ||
      !/^\d{1,4}$/.test(width) || pixels < 1 || pixels > 1280 || Object.keys(req.query).length) {
    return res.sendStatus(404);
  }
  void readMenuImage(slug, asset, pixels).then(bytes =>
    bytes ? res.type('image/webp').send(bytes) : res.sendStatus(404)
  ).catch(() => next(ownerError(503, 'PUBLIC_MENU_IMAGE_UNAVAILABLE')));
});
router.all('/menu/:slug/privacy', rateLimit({ windowMs: 60_000, limit: 120 }), (req, res, next) => {
  if (req.method !== 'GET' && req.method !== 'POST') return res.sendStatus(405);
  void publicPrivacy(req, res).catch(next);
});
router.post('/menu/:slug/vitals', rateLimit({windowMs:60_000,limit:30,standardHeaders:true,legacyHeaders:false}), collectPublicVitals);
router.post('/menu/:slug/events', rateLimit({ windowMs: 60_000, limit: 60, standardHeaders: true, legacyHeaders: false }), collectMenuAnalytics);
router.post('/menu/:slug/like/:itemId', likeLimiter, likeItemController as any);

export default router;
