import { NextFunction, Response } from 'express';
import { z } from 'zod';
import { supabaseAdmin } from '../config/supabase';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { mapEntitlementDatabaseError } from '../services/entitlement.service';
import { ownerError } from '../services/owner-session.service';

const setupInput = z.object({
  step: z.number().int().min(0).max(5),
  skip: z.literal(true).optional(),
  product: z.object({
    name: z.string().trim().min(2).max(100),
    priceCents: z.number().int().min(1).max(99999999),
  }).strict().optional(),
}).strict();

export async function advanceOwnerSetup(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    res.setHeader('Cache-Control', 'no-store');
    if (!req.userId || !req.businessId) throw ownerError(401, 'UNAUTHORIZED');
    const input = setupInput.parse(req.body);
    if (input.product && (input.step !== 4 || input.skip)) throw ownerError(400, 'INVALID_SETUP_STEP');
    const { data, error } = await supabaseAdmin.rpc('advance_owner_setup', {
      p_user: req.userId,
      p_business: req.businessId,
      p_step: input.step,
      p_product_name: input.product?.name ?? null,
      p_product_price: input.product ? input.product.priceCents / 100 : null,
      ...(input.skip ? { p_skip: true } : {}),
    });
    if (error) {
      if (error.message === 'SETUP_UNAUTHORIZED') throw ownerError(403, error.message);
      if (['INVALID_SETUP_STEP', 'INVALID_SETUP_PRODUCT'].includes(error.message)) throw ownerError(409, error.message);
      throw mapEntitlementDatabaseError(error) ?? ownerError(503, 'SETUP_UNAVAILABLE');
    }
    return res.json({ success: true, data: { step: data } });
  } catch (error) { next(error); }
}
