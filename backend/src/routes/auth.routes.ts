import { Router } from 'express';
import { requireOwnerOrigin, ownerLogin, ownerRegister, ownerMe, ownerLogout, ownerForgotPassword,
  ownerRecover, ownerRecoverySession, ownerResetPassword, ownerMigrateSession, ownerCompleteRegistration,
  ownerUpdateProfile, ownerDevices, ownerEndDevice, ownerDeletionPolicy } from '../controllers/owner-auth.controller';
import rateLimit from 'express-rate-limit';
import { ownerPlans, ownerCreatePlanIntent, ownerReadPlanIntent, ownerChangePassword, ownerDeleteAccount } from '../controllers/owner-commercial.controller';
import { ownerOrigins } from '../services/owner-session.service';
import { registrationStatus, validateBetaInvitation } from '../controllers/owner-auth.controller';
import { sharedRateLimit } from '../middleware/shared-rate-limit.middleware';

const router = Router();
router.get('/registration-status', sharedRateLimit('beta-status', 45), registrationStatus);
router.post('/invites/validate', requireOwnerOrigin, sharedRateLimit('beta-invite-check', 5, 900),
  sharedRateLimit('beta-invite-check-global', 120, 900, () => 'all'), validateBetaInvitation);
router.get('/plans', ownerPlans);
router.post('/plan-intents', rateLimit({ windowMs: 30*60*1000, limit: 20, standardHeaders: true, legacyHeaders: false }), requireOwnerOrigin, ownerCreatePlanIntent);
router.get('/plan-intents/:id', rateLimit({ windowMs: 15*60*1000, limit: 60, standardHeaders: true, legacyHeaders: false }), ownerReadPlanIntent);
router.post('/change-password', ownerChangePassword);
router.post('/delete-account', ownerDeleteAccount);

// Rota de Cadastro de Novo Estabelecimento
router.post('/register', rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false }), requireOwnerOrigin, ownerRegister);

// Rota de Ativação por Token (ACT-XXXX)

// Rota de Login
router.post('/login', requireOwnerOrigin, ownerLogin);
router.get('/me', ownerMe);
const settingsLimiter = rateLimit({ windowMs: 60_000, limit: 40, standardHeaders: true, legacyHeaders: false });
router.patch('/profile', settingsLimiter, ownerUpdateProfile);
router.get('/sessions', settingsLimiter, ownerDevices);
router.delete('/sessions/:id', settingsLimiter, ownerEndDevice);
router.get('/deletion-policy', settingsLimiter, ownerDeletionPolicy);
router.post('/logout', ownerLogout());
router.post('/logout-all', ownerLogout(true));
router.post('/forgot-password', requireOwnerOrigin, ownerForgotPassword);
// Old email links only lead to login; no token is consumed or account altered.
router.get('/confirm-email', (_req, res) => {
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  res.redirect(303, new URL('/login', ownerOrigins()[0]).toString());
});
router.get('/recover', ownerRecover);
router.get('/recovery-session', ownerRecoverySession);
router.post('/reset-password', ownerResetPassword);
router.post('/complete-registration', ownerCompleteRegistration);
router.post('/migrate-session', requireOwnerOrigin, ownerMigrateSession);

export default router;
