import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import type { Session, User } from '@supabase/supabase-js';
import { createPasswordAuthClient, supabaseAdmin } from '../config/supabase';
import { isDemoMode, localDb } from '../config/localDb';
import { measureAuth } from './request-performance.service';

export function ownerError(status: number, code: string, message = 'Não foi possível concluir a solicitação.') {
  return Object.assign(new Error(message), { status, code });
}
export const ownerOrigins = () => (process.env.FRONTEND_ORIGINS ||
  (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:4200,http://127.0.0.1:4200'))
  .split(',').map(value => value.trim()).filter(value => value && value !== '*');
export const ownerCookieName = () => process.env.NODE_ENV === 'production' ? '__Host-pc_owner_session' : 'pc_owner_session';
export const ownerCookieOptions = (maxAge?: number) => ({
  httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' as const, path: '/',
  ...(maxAge === undefined ? {} : { maxAge })
});
export const sessionHash = (value: string) => createHash('sha256').update(value).digest('hex');
const demoKey = randomBytes(32);
function encryptionKey(): Buffer {
  const configured = process.env.OWNER_SESSION_ENCRYPTION_KEY || '';
  if (!configured && isDemoMode()) return demoKey;
  const key = Buffer.from(configured, 'base64');
  if (!/^[A-Za-z0-9+/]{43}=$/.test(configured) || key.length !== 32) {
    throw ownerError(503, 'SESSION_CONFIGURATION_ERROR');
  }
  return key;
}
interface Tokens { accessToken: string; refreshToken: string }
export function encryptOwnerTokens(tokens: Tokens, hash: string): string {
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), nonce);
  cipher.setAAD(Buffer.from(hash));
  const body = Buffer.concat([cipher.update(JSON.stringify(tokens), 'utf8'), cipher.final()]);
  return ['v1', nonce.toString('base64url'), cipher.getAuthTag().toString('base64url'), body.toString('base64url')].join('.');
}
export function decryptOwnerTokens(value: string, hash: string): Tokens {
  const [version, nonce, tag, body, extra] = value.split('.');
  if (version !== 'v1' || !nonce || !tag || !body || extra) throw ownerError(401, 'SESSION_INVALID');
  const key = encryptionKey();
  try {
    const cipher = createDecipheriv('aes-256-gcm', key, Buffer.from(nonce, 'base64url'));
    cipher.setAAD(Buffer.from(hash));
    cipher.setAuthTag(Buffer.from(tag, 'base64url'));
    const result = JSON.parse(Buffer.concat([cipher.update(Buffer.from(body, 'base64url')), cipher.final()]).toString('utf8'));
    if (typeof result.accessToken !== 'string' || typeof result.refreshToken !== 'string') throw new Error();
    return result;
  } catch { throw ownerError(401, 'SESSION_INVALID'); }
}
export function ownerCookie(req: Request): string | undefined {
  const values = (req.headers.cookie || '').split(';').map(part => part.trim()).filter(part => part.startsWith(`${ownerCookieName()}=`));
  // Reject ambiguous cookies instead of trusting their order.
  if (values.length !== 1) return undefined;
  const token = values[0].slice(ownerCookieName().length + 1);
  return /^[a-f0-9]{64}$/.test(token) ? token : undefined;
}
export function ownerCsrf(token: string): string {
  return createHmac('sha256', encryptionKey()).update(`owner-csrf:v1:${token}`).digest('hex');
}
export function checkOwnerOrigin(req: Request, requireOrigin = false): void {
  const origin = req.get('origin');
  if ((origin && !ownerOrigins().includes(origin)) || (requireOrigin && !origin)
    || req.get('sec-fetch-site') === 'cross-site') throw ownerError(403, 'OWNER_ORIGIN_DENIED');
}
export function checkOwnerCsrf(req: Request, token: string): void {
  checkOwnerOrigin(req, true);
  const csrf = req.get('x-csrf-token') || '';
  const expected = ownerCsrf(token);
  if (!/^[a-f0-9]{64}$/.test(csrf) || !timingSafeEqual(Buffer.from(csrf), Buffer.from(expected))) {
    throw ownerError(403, 'CSRF_INVALID');
  }
}
interface SessionRow {
  session_hash: string; user_id: string; scope: 'owner' | 'recovery'; encrypted_tokens: string;
  token_expires_at: string; expires_at: string; last_seen_at: string; created_at: string; revoked_at: string | null;
  idle_expires_at: string;
  remember_device: boolean;
  device_id?: string;
  device_type?: string | null;
  browser_family?: string | null;
  os_family?: string | null;
}
const demoIdleMs = (remember: boolean) => (remember ? 168 * 60 : 30) * 60_000;
const rejectedIdentity = new Set(['session_not_found', 'session_expired', 'user_not_found', 'user_banned', 'identity_not_found']);
const rejectedRefresh = new Set([...rejectedIdentity, 'refresh_token_not_found', 'refresh_token_already_used']);
function rejectedByProvider(error: { code?: string; status?: number }, codes: Set<string>): boolean {
  return error.status !== undefined && error.status >= 400 && error.status < 500 &&
    ![408, 429].includes(error.status) && codes.has(error.code ?? '');
}
export const demoOwnerDeletionDays = 30;

function sessionDevice(userAgent = '') {
  const agent = userAgent.slice(0, 512);
  const browser = /Edg[eAiOS]*\//i.test(agent) ? 'Edge'
    : /OP[R]?\//i.test(agent) ? 'Opera'
    : /SamsungBrowser\//i.test(agent) ? 'Samsung Internet'
    : /Firefox\/|FxiOS\//i.test(agent) ? 'Firefox'
    : /Chrome\/|CriOS\//i.test(agent) ? 'Chrome'
    : /Safari\//i.test(agent) ? 'Safari' : null;
  const os = /iPad/i.test(agent) ? 'iPadOS' : /iPhone|iPod/i.test(agent) ? 'iOS'
    : /Android/i.test(agent) ? 'Android' : /CrOS/i.test(agent) ? 'ChromeOS'
    : /Windows/i.test(agent) ? 'Windows' : /Macintosh/i.test(agent) ? 'macOS'
    : /Linux/i.test(agent) ? 'Linux' : null;
  const type = os === 'iPadOS' || (os === 'Android' && !/Mobile/i.test(agent)) ? 'tablet'
    : /Mobile/i.test(agent) || os === 'iOS' ? 'mobile' : os ? 'desktop' : null;
  return { device_type: type, browser_family: browser, os_family: os };
}
export interface OwnerSession { hash: string; token: string; row: SessionRow; tokens: Tokens; user: Pick<User, 'id' | 'email'> }
const demoSessions = new Map<string, SessionRow>();
async function readRow(hash: string): Promise<SessionRow | null> {
  if (isDemoMode()) return demoSessions.get(hash) || null;
  const { data, error } = await supabaseAdmin.from('owner_sessions')
    .select('session_hash,user_id,scope,encrypted_tokens,token_expires_at,expires_at,idle_expires_at,remember_device,last_seen_at,created_at,revoked_at')
    .eq('session_hash', hash).maybeSingle();
  if (error) throw ownerError(503, 'SESSION_SERVICE_UNAVAILABLE');
  return data;
}
function assertLive(row: SessionRow | null): asserts row is SessionRow {
  const now = Date.now();
  if (!row || row.revoked_at || !(Date.parse(row.expires_at) > now && Date.parse(row.idle_expires_at) > now)) {
    throw ownerError(401, 'SESSION_EXPIRED', 'Sessão encerrada. Entre novamente.');
  }
}
export async function createOwnerSession(req: Request, res: Response, userId: string, session: Session,
  scope: 'owner' | 'recovery' = 'owner', maxLifetime?: number, rememberDevice = false): Promise<string> {
  const token = randomBytes(32).toString('hex');
  const hash = sessionHash(token);
  const remember = scope === 'owner' && rememberDevice;
  const now = Date.now();
  const previous = ownerCookie(req);
  const row: SessionRow = {
    session_hash: hash, user_id: userId, scope,
    encrypted_tokens: encryptOwnerTokens({ accessToken: session.access_token, refreshToken: session.refresh_token }, hash),
    token_expires_at: new Date((session.expires_at || Math.floor(now / 1000) + 300) * 1000).toISOString(),
    expires_at: '', idle_expires_at: '', remember_device: remember, created_at: new Date(now).toISOString(),
    last_seen_at: new Date(now).toISOString(), revoked_at: null
  };
  if (scope === 'owner') Object.assign(row, sessionDevice(req.get('user-agent')));
  if (isDemoMode()) {
    const lifetime = Math.min((scope === 'recovery' ? 15 : remember ? 720 * 60 : 8 * 60) * 60_000, maxLifetime ?? Infinity);
    row.expires_at = new Date(now + lifetime).toISOString();
    row.idle_expires_at = new Date(now + demoIdleMs(remember)).toISOString();
    row.device_id = randomUUID();
    if (previous) {
      const old = demoSessions.get(sessionHash(previous));
      if (old) { old.revoked_at = new Date().toISOString(); old.encrypted_tokens = ''; }
    }
    demoSessions.set(hash, row);
  } else {
    let issuedAt: number | null = null;
    try {
      const claims = JSON.parse(Buffer.from(session.access_token.split('.')[1], 'base64url').toString('utf8'));
      if (Number.isSafeInteger(claims.iat)) issuedAt = claims.iat;
    } catch { /* The database fails closed if a revocation cutoff exists. */ }
    const { data, error } = await supabaseAdmin.rpc('create_owner_session_v2', {
      p_hash: hash, p_user_id: userId, p_scope: scope, p_tokens: row.encrypted_tokens,
      p_token_expires_at: row.token_expires_at, p_expires_cap: maxLifetime === undefined ? null : new Date(now + maxLifetime).toISOString(),
      p_previous_hash: previous ? sessionHash(previous) : null, p_auth_issued_at: issuedAt,
      p_remember_device: remember, p_device_type: row.device_type ?? null,
      p_browser_family: row.browser_family ?? null, p_os_family: row.os_family ?? null
    });
    if (error || typeof data !== 'string' || !Number.isFinite(Date.parse(data))) throw ownerError(503, 'SESSION_CREATION_FAILED');
    row.expires_at = data;
  }
  const persistentLifetime = remember || scope === 'recovery' ? Math.max(0, Date.parse(row.expires_at) - Date.now()) : undefined;
  res.cookie(ownerCookieName(), token, ownerCookieOptions(persistentLifetime));
  res.setHeader('Cache-Control', 'no-store');
  return ownerCsrf(token);
}
export async function listOwnerDevices(session: OwnerSession) {
  const now = new Date().toISOString();
  const project = (row: Pick<SessionRow, 'session_hash' | 'created_at' | 'last_seen_at' | 'device_id' | 'device_type' | 'browser_family' | 'os_family'>) => ({
    id: row.device_id, current: row.session_hash === session.hash, createdAt: row.created_at,
    lastActiveAt: row.last_seen_at, deviceType: row.device_type ?? null, browser: row.browser_family ?? null,
    operatingSystem: row.os_family ?? null
  });
  if (isDemoMode()) return [...demoSessions.values()].filter(row => row.user_id === session.user.id
    && row.scope === 'owner' && !row.revoked_at && row.expires_at > now && row.idle_expires_at > now).map(project);
  const { data, error } = await supabaseAdmin.from('owner_sessions')
    .select('device_id,session_hash,device_type,browser_family,os_family,created_at,last_seen_at')
    .eq('user_id', session.user.id).eq('scope', 'owner').is('revoked_at', null)
    .gt('expires_at', now).gt('idle_expires_at', now).order('last_seen_at', { ascending: false });
  if (error) throw ownerError(503, 'SESSION_SERVICE_UNAVAILABLE');
  return data.map(project);
}

export async function revokeOwnerDevice(session: OwnerSession, deviceId: string) {
  if (isDemoMode()) {
    const row = [...demoSessions.values()].find(row => row.device_id === deviceId
      && row.user_id === session.user.id && row.scope === 'owner')?.session_hash;
    if (row === session.hash) throw ownerError(409, 'USE_CURRENT_LOGOUT');
    if (row) await revokeOwnerSession(session.user.id, row);
    return;
  }
  const { data, error } = await supabaseAdmin.from('owner_sessions').select('session_hash,encrypted_tokens')
    .eq('device_id', deviceId).eq('user_id', session.user.id).eq('scope', 'owner').is('revoked_at', null).maybeSingle();
  if (error) throw ownerError(503, 'SESSION_SERVICE_UNAVAILABLE');
  if (!data) return;
  if (data.session_hash === session.hash) throw ownerError(409, 'USE_CURRENT_LOGOUT');
  let authSessionId: string | null = null;
  try {
    const { accessToken } = decryptOwnerTokens(data.encrypted_tokens, data.session_hash);
    const claims = JSON.parse(Buffer.from(accessToken.split('.')[1], 'base64url').toString('utf8'));
    if (claims.sub === session.user.id && typeof claims.session_id === 'string'
      && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(claims.session_id)) {
      authSessionId = claims.session_id;
    }
  } catch { /* Revocation of the application session also applies to older or unreadable tokens. */ }
  const result = await supabaseAdmin.rpc('revoke_owner_device', {
    p_user_id: session.user.id, p_hash: data.session_hash, p_auth_session: authSessionId
  });
  if (result.error) throw ownerError(503, 'SESSION_SERVICE_UNAVAILABLE');
}
export async function resolveOwnerSession(req: Request, expectedScope: 'owner' | 'recovery' = 'owner'): Promise<OwnerSession> {
  return measureAuth(() => resolveSession(req, expectedScope));
}
async function resolveSession(req: Request, expectedScope: 'owner' | 'recovery'): Promise<OwnerSession> {
  const token = ownerCookie(req);
  if (!token) throw ownerError(401, 'UNAUTHORIZED', 'Entre na sua conta.');
  checkOwnerOrigin(req, !['GET', 'HEAD', 'OPTIONS'].includes(req.method));
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) checkOwnerCsrf(req, token);
  const hash = sessionHash(token);
  let row = await readRow(hash);
  assertLive(row);
  if (row.scope !== expectedScope) throw ownerError(403, 'SESSION_SCOPE_DENIED');
  let tokens = decryptOwnerTokens(row.encrypted_tokens, hash);
  if (!isDemoMode() && tokens.refreshToken && Date.parse(row.token_expires_at) <= Date.now() + 60_000) {
    const { data: lease, error } = await supabaseAdmin.rpc('claim_owner_session_refresh', { p_hash: hash });
    if (error) throw ownerError(503, 'SESSION_SERVICE_UNAVAILABLE');
    if (lease) {
      const leaseArgs = { p_hash: hash, p_lease: lease };
      const refresh = await Promise.resolve().then(() =>
        createPasswordAuthClient(AbortSignal.timeout(10_000)).auth.refreshSession({ refresh_token: tokens.refreshToken })
      ).catch(() => null);
      const data = refresh?.data;
      const refreshError = refresh?.error;
      if ((refreshError && rejectedByProvider(refreshError, rejectedRefresh)) ||
          (!refreshError && data?.user && data.user.id !== row.user_id)) {
        const rejected = await supabaseAdmin.rpc('reject_owner_session_refresh', leaseArgs);
        if (rejected.error) throw ownerError(503, 'SESSION_SERVICE_UNAVAILABLE');
        if (rejected.data) throw ownerError(401, 'SESSION_EXPIRED');
        assertLive(await readRow(hash));
        throw ownerError(503, 'SESSION_BUSY');
      }
      if (refreshError || !data?.session || !data.user || !Number.isFinite(data.session.expires_at)) {
        // Allow an ambiguous transport failure to settle before another instance retries.
        if (refreshError?.status === 429 || (refreshError?.status && refreshError.status < 500 &&
            refreshError.status !== 408)) await supabaseAdmin.rpc('defer_owner_session_refresh', leaseArgs);
        throw ownerError(503, 'SESSION_SERVICE_UNAVAILABLE');
      }
      tokens = { accessToken: data.session.access_token, refreshToken: data.session.refresh_token };
      const { data: completed, error: updateError } = await supabaseAdmin.rpc('complete_owner_session_refresh', {
        p_hash: hash, p_lease: lease, p_tokens: encryptOwnerTokens(tokens, hash),
        p_token_expires_at: new Date(data.session.expires_at! * 1000).toISOString()
      });
      if (updateError) throw ownerError(503, 'SESSION_SERVICE_UNAVAILABLE');
      if (!completed) {
        assertLive(await readRow(hash));
        throw ownerError(503, 'SESSION_BUSY');
      }
    } else {
      // Other instances share the refresh lease. Never reuse a refresh token concurrently.
      const previousTokens = row.encrypted_tokens;
      for (const delay of [100, 200, 400, 800]) {
        await new Promise(resolve => setTimeout(resolve, delay));
        row = await readRow(hash); assertLive(row);
        if (row.encrypted_tokens !== previousTokens) break;
      }
      if (row.encrypted_tokens === previousTokens || Date.parse(row.token_expires_at) <= Date.now()) {
        throw ownerError(503, 'SESSION_BUSY', 'Tente novamente em instantes.');
      }
      tokens = decryptOwnerTokens(row.encrypted_tokens, hash);
    }
  }
  let user: OwnerSession['user'];
  if (isDemoMode()) {
    const local = localDb.users.find(value => value.id === row!.user_id);
    if (!local) throw ownerError(401, 'SESSION_INVALID');
    user = { id: local.id, email: local.email };
    row.last_seen_at = new Date().toISOString();
    row.idle_expires_at = new Date(Date.now() + demoIdleMs(row.remember_device)).toISOString();
  } else {
    // Independent identity reads. Both must pass before the existing final
    // conditional touch/revocation check; no session decision is cached.
    const [{ data, error }, { data: admin, error: identityError }] = await Promise.all([
      supabaseAdmin.auth.getUser(tokens.accessToken).catch(() => { throw ownerError(503, 'SESSION_SERVICE_UNAVAILABLE'); }),
      supabaseAdmin.from('admin_identities').select('user_id').eq('user_id', row.user_id).maybeSingle()
    ]);
    if (error) {
      if (rejectedByProvider(error, rejectedIdentity)) throw ownerError(401, 'SESSION_INVALID');
      throw ownerError(503, 'SESSION_SERVICE_UNAVAILABLE');
    }
    if (data.user?.id !== row.user_id) throw ownerError(401, 'SESSION_INVALID');
    if (identityError) throw ownerError(503, 'SESSION_SERVICE_UNAVAILABLE');
    if (admin) throw ownerError(403, 'WRONG_LOGIN_AREA');
    user = data.user;
    // Conditional update is also a final revocation check after a refresh or identity lookup.
    const { data: touched, error: touchError } = await supabaseAdmin.rpc('touch_owner_session', { p_hash: hash });
    if (touchError) throw ownerError(503, 'SESSION_SERVICE_UNAVAILABLE');
    if (!touched) throw ownerError(401, 'SESSION_REVOKED');
  }
  return { token, hash, row, tokens, user };
}
export async function revokeOwnerSession(userId: string, hash: string | null): Promise<void> {
  if (isDemoMode()) {
    for (const row of demoSessions.values()) if (row.user_id === userId && (!hash || row.session_hash === hash)) {
      row.revoked_at = new Date().toISOString(); row.encrypted_tokens = '';
    }
    return;
  }
  const { error } = await supabaseAdmin.rpc('revoke_owner_sessions', { p_user_id: userId, p_hash: hash });
  if (error) throw ownerError(503, 'SESSION_SERVICE_UNAVAILABLE');
}
export async function enforceOwnerAttempts(req: Request, action: 'login' | 'register' | 'forgot', email: string): Promise<void> {
  const window = action === 'login' ? 900 : 3600;
  const limits = action === 'login' ? [10, 50] : action === 'register' ? [3, 10] : [4, 20];
  const subjects = [`email:${email.trim().toLowerCase()}`, `ip:${req.ip || 'unknown'}`];
  for (let index = 0; index < subjects.length; index++) {
    const hash = createHmac('sha256', encryptionKey()).update(`owner-rate:${subjects[index]}`).digest('hex');
    if (isDemoMode()) continue; // Express IP gates remain active in the isolated demo.
    const { data, error } = await supabaseAdmin.rpc('reserve_owner_auth_attempt', {
      p_action: action, p_subject_hash: hash, p_limit: limits[index], p_window_seconds: window
    });
    if (error) throw ownerError(503, 'AUTH_SERVICE_UNAVAILABLE');
    if (!data) throw ownerError(429, 'TOO_MANY_REQUESTS', 'Aguarde antes de tentar novamente.');
  }
}
