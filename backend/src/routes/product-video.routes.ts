import { Router } from 'express';
import { authenticateJwt } from '../middleware/auth.middleware';
import { publishReadyMediaController } from '../controllers/product-playback.controller';

const router = Router();

// The MVP only publishes ready images. Product video routes stay offline.
router.post('/media/publish-ready', authenticateJwt as any, publishReadyMediaController as any);
router.use('/:itemId/media', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.sendStatus(404);
});

export default router;
