import request from 'supertest';
import app from '../server';

describe('video route security gates', () => {
  it('does not expose Direct Upload in the MVP', async () => {
    const response = await request(app)
      .post('/api/v1/items/11111111-1111-4111-8111-111111111111/media/video/upload-intent')
      .set('Origin', 'http://localhost:4200')
      .send({ fileSizeBytes: 1024, mimeType: 'video/mp4' });

    expect(response.status).toBe(404);
  });

  it('rejects a webhook without a valid Mux signature', async () => {
    const response = await request(app)
      .post('/api/v1/webhooks/mux')
      .set('Content-Type', 'application/json')
      .send({ id: 'fake-event', type: 'video.asset.ready', data: { id: 'fake-asset' } });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_WEBHOOK_SIGNATURE');
  });

  it('does not expose owner preview playback in the MVP', async () => {
    const response = await request(app)
      .post('/api/v1/items/11111111-1111-4111-8111-111111111111/media/22222222-2222-4222-8222-222222222222/playback')
      .send({});

    expect(response.status).toBe(404);
  });

  it('keeps GET cron endpoints private and never authorizes owner control of breakers', async () => {
    expect((await request(app).get('/api/v1/internal/videos/reconcile')).status).toBe(401);
    expect((await request(app).get('/api/v1/internal/operations/accounts/purge')).status).toBe(401);
    expect((await request(app).post('/api/v1/admin/video-security/state').send({state:'NORMAL'})).status).toBe(401);
  });

  it('does not expose public playback in the MVP', async () => {
    const path = '/api/v1/public/menus/tenant-test/items/11111111-1111-4111-8111-111111111111/media/22222222-2222-4222-8222-222222222222/playback';
    const response = await request(app).post(path).send({});
    expect(response.status).toBe(404);
    expect(response.headers['cache-control']).toContain('no-store');
  });
});
