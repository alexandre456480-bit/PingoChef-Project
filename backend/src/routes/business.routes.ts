import { Router } from 'express';
import { getBusinessController, updateBusinessController,
  publishBusinessMenuController, unpublishBusinessMenuController } from '../controllers/business.controller';
import { authenticateJwt } from '../middleware/auth.middleware';
import { getTutorial, updateTutorial } from '../controllers/tutorial.controller';
import { advanceOwnerSetup } from '../controllers/owner-setup.controller';

const router = Router();

// Todas as rotas de gerenciamento da empresa exigem autenticação JWT
router.use(authenticateJwt as any);

router.get('/', getBusinessController as any);
router.put('/', updateBusinessController as any);
router.post('/publish', publishBusinessMenuController as any);
router.post('/unpublish', unpublishBusinessMenuController as any);
router.get('/tutorial', getTutorial as any);
router.patch('/tutorial', updateTutorial as any);
router.patch('/initial-setup', advanceOwnerSetup);

export default router;
