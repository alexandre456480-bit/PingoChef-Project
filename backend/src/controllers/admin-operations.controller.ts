import type { Response, NextFunction } from 'express';
import { z } from 'zod';
import { createAuditedAdminClient } from '../config/supabase';
import { hashInvitationCode } from '../services/invitation-hash.service';
import { generateBetaCode, readPrivateBeta } from '../services/private-beta.service';
import { ownerError } from '../services/owner-session.service';
import type { AdminRequest } from '../middleware/admin.middleware';

const inviteSchema = z.object({
  email: z.string().trim().email().max(254).optional(),
  recipientName: z.string().trim().min(1).max(120).optional(),
  notes: z.string().trim().min(1).max(500).optional(),
  expiresInDays: z.number().int().min(1).max(90).default(30),
  planCode: z.enum(['FREE', 'BASIC', 'MEDIUM', 'PRO']).default('FREE'),
  planDays: z.number().int().min(1).max(365).optional(),
}).strict().refine(body => (body.planCode === 'FREE') === (body.planDays === undefined), {
  path: ['planDays'], message: 'Informe a duração para um plano pago.',
});
const lifecycleSchema = z.object({
  status: z.enum(['ACTIVE', 'SUSPENDED', 'PENDING_DELETION']),
  reason: z.string().trim().max(500).optional(),
  confirmBusinessId: z.string().uuid().optional(),
  retentionDays: z.number().int().min(1).max(365).default(30)
}).strict();
const uuid = z.string().uuid();

export async function assignBusinessPlan(req: AdminRequest, res: Response, next: NextFunction) {
  try {
    const businessId = uuid.parse(req.params.id);
    const body = z.object({ planCode: z.enum(['FREE', 'BASIC', 'MEDIUM', 'PRO']),
      reason: z.string().trim().min(3).max(500) }).strict().parse(req.body);
    const { data, error } = await createAuditedAdminClient(req, res).rpc('admin_assign_business_plan', {
      p_actor: req.adminUserId!, p_business_id: businessId, p_plan_code: body.planCode, p_reason: body.reason
    });
    if (error) {
      if (error.message === 'BILLING_MANAGED_SUBSCRIPTION') return res.status(409).json({ success: false, error: { code: 'BILLING_MANAGED_SUBSCRIPTION' } });
      throw error;
    }
    return data ? res.json({ success: true, data: { businessId, planCode: body.planCode } })
      : res.status(404).json({ success: false, error: { code: 'BUSINESS_NOT_FOUND' } });
  } catch (error) { next(error); }
}

export async function createInvitation(req: AdminRequest, res: Response, next: NextFunction) {
  try {
    const { email, expiresInDays, recipientName, notes, planCode, planDays } = inviteSchema.parse(req.body);
    const expiresAt = new Date(Date.now() + expiresInDays * 86400000).toISOString();
    const client = createAuditedAdminClient(req, res);
    for (let attempt = 0; attempt < 8; attempt++) {
      const code = generateBetaCode();
      const { data: id, error } = await client.rpc('create_beta_invitation', {
        p_actor: req.adminUserId!, p_email: email?.toLowerCase() ?? null,
        p_code_hash: hashInvitationCode(code), p_expires_at: expiresAt,
        p_code_hint: code[0] + '••••' + code[5], p_recipient_name: recipientName ?? null, p_notes: notes ?? null,
        p_plan_code: planCode, p_plan_days: planDays ?? null,
      });
      if (error) throw ownerError(503, 'INVITATION_UNAVAILABLE');
      if (id) {
        res.setHeader('Cache-Control', 'no-store');
        return res.status(201).json({ success: true, data: { id, email: email?.toLowerCase() ?? null, code, expiresAt, planCode, planDays: planDays ?? null } });
      }
    }
    throw ownerError(503, 'INVITATION_UNAVAILABLE');
  } catch (error) { next(error); }
}

export async function registrationSettings(req: AdminRequest, res: Response, next: NextFunction) {
  try {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'GET') return res.json({ success: true, data: { privateBeta: await readPrivateBeta() } });
    const { privateBeta } = z.object({ privateBeta: z.boolean() }).strict().parse(req.body);
    const { data, error } = await createAuditedAdminClient(req, res).rpc('admin_set_private_beta', {
      p_actor: req.adminUserId!, p_enabled: privateBeta
    });
    if (error || typeof data !== 'boolean') throw ownerError(503, 'REGISTRATION_UNAVAILABLE');
    return res.json({ success: true, data: { privateBeta: data } });
  } catch (error) { next(error); }
}

export async function revokeInvitation(req: AdminRequest, res: Response, next: NextFunction) {
  try {
    const id = uuid.parse(req.params.id);
    const { data, error } = await createAuditedAdminClient(req, res).rpc('revoke_customer_invitation', {
      p_actor: req.adminUserId!, p_invitation_id: id
    });
    if (error) throw error;
    return data ? res.status(204).send()
      : res.status(404).json({ success: false, error: { code: 'INVITATION_NOT_FOUND' } });
  } catch (error) { next(error); }
}

export async function changeBusinessLifecycle(req: AdminRequest, res: Response, next: NextFunction) {
  try {
    const businessId = uuid.parse(req.params.id);
    const body = lifecycleSchema.parse(req.body);
    if (body.status === 'SUSPENDED' && !body.reason) {
      return res.status(400).json({ success: false, error: { code: 'SUSPENSION_REASON_REQUIRED' } });
    }
    if (body.status === 'PENDING_DELETION' && body.confirmBusinessId !== businessId) {
      return res.status(400).json({ success: false, error: { code: 'DELETION_CONFIRMATION_REQUIRED' } });
    }
    const rpc = req.adminExpectedLifecycle ? 'admin_transition_business' : 'set_business_lifecycle';
    const { data, error } = await createAuditedAdminClient(req, res).rpc(rpc, {
      p_actor: req.adminUserId!, p_business_id: businessId,
      p_next_status: body.status, p_reason: body.reason || null,
      p_retention_days: body.retentionDays,
      ...(req.adminExpectedLifecycle ? { p_expected_status: req.adminExpectedLifecycle } : {})
    });
    if (error) {
      if (String(error.message).includes('Legacy business requires migration')) {
        return res.status(409).json({ success: false, error: { code: 'LEGACY_ACCOUNT_REVIEW_REQUIRED' } });
      }
      if (String(error.message).includes('Invalid lifecycle transition')) {
        return res.status(409).json({ success: false, error: { code: 'INVALID_LIFECYCLE_TRANSITION' } });
      }
      throw error;
    }
    return data ? res.status(200).json({ success: true, data: { businessId, status: body.status } })
      : res.status(404).json({ success: false, error: { code: 'BUSINESS_NOT_FOUND' } });
  } catch (error) { next(error); }
}

export function lifecycleAction(status: 'ACTIVE' | 'SUSPENDED' | 'PENDING_DELETION',
  expected: 'ACTIVE' | 'SUSPENDED' | 'ACTIVE_OR_SUSPENDED') {
  return (req: AdminRequest, res: Response, next: NextFunction) => {
    req.body = { ...req.body, status };
    req.adminExpectedLifecycle = expected;
    return changeBusinessLifecycle(req, res, next);
  };
}

export async function cancelBusinessDeletion(req: AdminRequest, res: Response, next: NextFunction) {
  try {
    const businessId = uuid.parse(req.params.id);
    z.object({}).strict().parse(req.body);
    const { data: status, error } = await createAuditedAdminClient(req, res).rpc('admin_cancel_business_deletion', {
      p_actor: req.adminUserId!, p_business_id: businessId
    });
    if (error) {
      if (String(error.message).includes('Invalid lifecycle transition'))
        return res.status(409).json({ success: false, error: { code: 'INVALID_LIFECYCLE_TRANSITION' } });
      throw error;
    }
    return status ? res.json({ success: true, data: { businessId, status } })
      : res.status(404).json({ success: false, error: { code: 'BUSINESS_NOT_FOUND' } });
  } catch (error) { next(error); }
}

const freePeriodSchema = z.object({
  days: z.number().int().min(1).max(365),
  reason: z.string().trim().min(3).max(500)
}).strict();

export async function grantFreePeriod(req: AdminRequest, res: Response, next: NextFunction) {
  try {
    const businessId = uuid.parse(req.params.id);
    const { days, reason } = freePeriodSchema.parse(req.body);
    const requestId = String(res.locals.requestId || '');
    const { data: id, error } = await createAuditedAdminClient(req, res).rpc('grant_free_days', {
      p_actor: req.adminUserId!, p_business_id: businessId, p_days: days,
      p_reason: reason, p_ip: req.ip || null,
      p_user_agent: null,
      p_request_id: uuid.safeParse(requestId).success ? requestId : null
    });
    if (error) throw error;
    return id ? res.status(201).json({ success: true, data: { id, businessId, days } })
      : res.status(404).json({ success: false, error: { code: 'BUSINESS_NOT_FOUND' } });
  } catch (error) { next(error); }
}

export async function revokeCustomerSessions(req: AdminRequest, res: Response, next: NextFunction) {
  try {
    const businessId = uuid.parse(req.params.id);
    const body = z.object({ confirmBusinessId: uuid }).strict().parse(req.body);
    if (body.confirmBusinessId !== businessId)
      return res.status(400).json({ success: false, error: { code: 'CONFIRMATION_REQUIRED' } });
    const { data, error } = await createAuditedAdminClient(req, res).rpc('admin_revoke_customer_sessions', {
      p_actor: req.adminUserId!, p_business_id: businessId
    });
    if (error) throw error;
    return data ? res.status(204).send()
      : res.status(404).json({ success: false, error: { code: 'BUSINESS_NOT_FOUND' } });
  } catch (error) { next(error); }
}
