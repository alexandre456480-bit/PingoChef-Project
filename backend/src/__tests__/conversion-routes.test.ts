import { randomUUID } from 'node:crypto';
import request from 'supertest';
import app from '../server';
import { supabaseAdmin } from '../config/supabase';

jest.mock('../config/supabase', () => ({
  isSupabaseConfigured: true, supabaseAdmin: { rpc: jest.fn(), from: jest.fn() }
}));

const endpoint = '/api/v1/public/conversions/events';
const rpc = supabaseAdmin.rpc as jest.Mock;
const body = () => ({
  session: randomUUID(), visitor: randomUUID(), source: 'referral', device: 'mobile',
  tags: { utm_campaign: 'dezembro' }, events: [{ name: 'page_view', detail: '', seq: 1, value: 0 }]
});
const collect = () => request(app).post(endpoint).set('Sec-Fetch-Site', 'same-origin').set('User-Agent', 'Mozilla/5.0');

beforeEach(() => {
  rpc.mockReset().mockResolvedValue({ data: true, error: null });
  process.env.OWNER_SESSION_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
});

test('stores a bounded anonymous batch and rejects fields outside the event contract', async () => {
  expect((await collect().send(body())).status).toBe(204);
  expect(rpc).toHaveBeenCalledWith('record_conversion_events', expect.objectContaining({
    p_tags: { utm_campaign: 'dezembro' }, p_device: 'mobile'
  }));
  rpc.mockClear();
  expect((await collect().send({ ...body(), name: 'Cliente' })).status).toBe(400);
  expect(rpc).not.toHaveBeenCalledWith('record_conversion_events', expect.anything());
});

test('drops cross-origin traffic, privacy signals and administrative traffic', async () => {
  expect((await collect().set('Sec-Fetch-Site', 'cross-site').send(body())).status).toBe(204);
  expect((await collect().set('Sec-GPC', '1').send(body())).status).toBe(204);
  expect((await collect().set('Cookie', 'pc_admin_session=internal').send(body())).status).toBe(204);
  expect(rpc).not.toHaveBeenCalled();
});

test('protects the aggregate report behind administrator authorization', async () => {
  const response = await request(app).get('/api/v1/admin/conversions');
  expect([401, 403]).toContain(response.status);
  expect(rpc).not.toHaveBeenCalledWith('conversion_report', expect.anything());
});
