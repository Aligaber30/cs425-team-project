import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { createFakeConnection, createTestApp, TEST_FRONTEND_ORIGIN } from './helpers/create-test-app.js';
import { startFakeChildrenService } from './helpers/fake-children-service.js';

// Uses the fake database (see helpers/create-test-app.ts), never MongoDB Atlas.
describe('AppController (e2e)', () => {
  let children: Awaited<ReturnType<typeof startFakeChildrenService>>;
  let app: INestApplication<App>;
  let connection: ReturnType<typeof createFakeConnection>;

  beforeAll(async () => {
    children = await startFakeChildrenService();
  });
  afterAll(async () => {
    await children.close();
  });
  beforeEach(async () => {
    ({ app, fakeConnection: connection } = await createTestApp(children.url));
  });
  afterEach(async () => {
    await app.close();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer()).get('/').expect(200).expect('Hello World!');
  });

  describe('GET /health (no login needed)', () => {
    it('answers 200 { status: "ok" } when MongoDB answers', async () => {
      const res = await request(app.getHttpServer()).get('/health').expect(200);
      expect(res.body).toEqual({ status: 'ok' });
    });

    it('answers 503 when MongoDB is not connected', async () => {
      connection.readyState = 0;
      const res = await request(app.getHttpServer()).get('/health').expect(503);
      expect(res.body).toMatchObject({ statusCode: 503, message: 'Database is not connected' });
    });

    it('answers 503 when MongoDB does not answer the ping', async () => {
      connection.pingFails = true;
      const res = await request(app.getHttpServer()).get('/health').expect(503);
      expect(res.body).toMatchObject({ statusCode: 503, message: 'Database did not answer' });
    });
  });

  describe('CORS', () => {
    it('allows the frontend origin and exposes X-Response-Time', async () => {
      const res = await request(app.getHttpServer()).get('/health').set('Origin', TEST_FRONTEND_ORIGIN).expect(200);
      expect(res.headers['access-control-allow-origin']).toBe(TEST_FRONTEND_ORIGIN);
      expect(res.headers['access-control-expose-headers']).toBe('X-Response-Time');
    });

    it('lets the frontend send the Authorization header (preflight)', async () => {
      const res = await request(app.getHttpServer())
        .options('/attendance/scan')
        .set('Origin', TEST_FRONTEND_ORIGIN)
        .set('Access-Control-Request-Method', 'POST')
        .set('Access-Control-Request-Headers', 'authorization,content-type')
        .expect(204);
      expect(res.headers['access-control-allow-headers']).toMatch(/authorization/i);
    });

    it('does not allow any other website', async () => {
      const res = await request(app.getHttpServer()).get('/health').set('Origin', 'https://evil.example.com').expect(200);
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
    });
  });
});
