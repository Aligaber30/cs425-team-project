import request from 'supertest';
import { createTestApp } from './helpers/create-test-app.js';

describe('messaging-service skeleton', () => {
  let ctx: Awaited<ReturnType<typeof createTestApp>>;

  beforeEach(async () => {
    ctx = await createTestApp();
  });
  afterEach(async () => {
    await ctx.app.close();
  });

  it('GET /health answers ok while the database is connected', async () => {
    const res = await request(ctx.app.getHttpServer()).get('/health').expect(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /health answers 503 when the database is not connected', async () => {
    ctx.connection.readyState = 0;
    const res = await request(ctx.app.getHttpServer()).get('/health').expect(503);
    expect(res.body).toEqual({ statusCode: 503, message: 'Database is not connected' });
  });

  it('every answer carries an X-Request-Id, and a caller\'s own id is reused', async () => {
    const fresh = await request(ctx.app.getHttpServer()).get('/health');
    expect(fresh.headers['x-request-id']).toMatch(/^[\w-]+$/);
    const reused = await request(ctx.app.getHttpServer()).get('/health').set('X-Request-Id', 'abc-123');
    expect(reused.headers['x-request-id']).toBe('abc-123');
  });

  it('an unknown path gets the team\'s error shape', async () => {
    const res = await request(ctx.app.getHttpServer()).get('/nope').expect(404);
    expect(res.body).toEqual({ statusCode: 404, message: expect.any(String) });
    expect(res.headers['x-request-id']).toBeDefined();
  });
});
