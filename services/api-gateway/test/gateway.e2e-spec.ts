import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { GatewayModule } from '../src/gateway/gateway.module';
import { setupApp } from './setup';

// One stand-in "service" that answers for every route. It sends its own CORS header on purpose,
// to prove that the gateway removes it. It echoes what it received, so we can see what was forwarded.
function startStub(): Promise<{ server: http.Server; url: string; streamClosed: () => boolean }> {
  let streamClosed = false;
  const server = http.createServer((req, res) => {
    res.setHeader('access-control-allow-origin', '*');
    if (req.url === '/health') {
      res.setHeader('content-type', 'application/json');
      return res.end(JSON.stringify({ status: 'ok' }));
    }
    if (req.url?.startsWith('/notifications/stream')) {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' });
      res.write('event: request.created\ndata: {"id":"r1"}\n\n');
      const timer = setTimeout(() => res.write('event: request.updated\ndata: {"id":"r1"}\n\n'), 300);
      req.on('close', () => {
        streamClosed = true;
        clearTimeout(timer);
      });
      return;
    }
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      res.setHeader('content-type', 'application/json');
      if (req.url === '/auth/missing') {
        res.statusCode = 404;
        return res.end(JSON.stringify({ message: 'nope' }));
      }
      res.statusCode = req.method === 'POST' ? 201 : 200;
      res.end(
        JSON.stringify({
          method: req.method,
          url: req.url,
          authorization: req.headers.authorization ?? null,
          requestId: req.headers['x-request-id'] ?? null,
          forwardedFor: req.headers['x-forwarded-for'] ?? null,
          body: body ? JSON.parse(body) : null,
        }),
      );
    });
  });
  return new Promise((resolve) =>
    server.listen(0, '127.0.0.1', () =>
      resolve({ server, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, streamClosed: () => streamClosed }),
    ),
  );
}

async function makeApp(env: Record<string, string>): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, load: [() => env] }), GatewayModule],
  }).compile();
  const app = moduleRef.createNestApplication({ bodyParser: false });
  app.enableCors({ origin: ['http://localhost:3000'], exposedHeaders: ['x-request-id'] });
  setupApp(app);
  await app.init();
  return app;
}

describe('api-gateway (HTTP, stand-in services)', () => {
  let stub: Awaited<ReturnType<typeof startStub>>;
  let app: INestApplication;
  const DOWN = 'http://127.0.0.1:1'; // nothing listens here
  const server = () => app.getHttpServer();

  beforeAll(async () => {
    stub = await startStub();
    app = await makeApp({
      AUTH_SERVICE_URL: stub.url,
      REGISTRATION_SERVICE_URL: stub.url,
      NOTIFICATIONS_SERVICE_URL: stub.url,
      CHILDREN_SERVICE_URL: stub.url,
      USERS_SERVICE_URL: DOWN,
      ATTENDANCE_SERVICE_URL: DOWN,
      MEALS_SERVICE_URL: DOWN,
      NAPS_SERVICE_URL: DOWN,
      MESSAGING_SERVICE_URL: DOWN,
      REPORTS_SERVICE_URL: DOWN,
      ACTIVITIES_SERVICE_URL: DOWN,
      LEARNING_SERVICE_URL: DOWN,
    });
  });

  afterAll(async () => {
    await app.close();
    stub.server.close();
  });

  it('forwards the path, the query and the login header to the right service', async () => {
    const res = await request(server()).get('/auth/me?x=1').set('Authorization', 'Bearer abc.def.ghi').expect(200);
    expect(res.body).toMatchObject({ method: 'GET', url: '/auth/me?x=1', authorization: 'Bearer abc.def.ghi' });
  });

  it('forwards a JSON body untouched and keeps the service status (201)', async () => {
    const res = await request(server())
      .post('/registrations')
      .send({ name: 'Layla', email: 'layla@example.com', password: 'longenough', role: 'teacher' })
      .expect(201);
    expect(res.body.body).toEqual({ name: 'Layla', email: 'layla@example.com', password: 'longenough', role: 'teacher' });
  });

  it('passes the error of a service through (404 with its own message)', async () => {
    const res = await request(server()).get('/auth/missing').expect(404);
    expect(res.body.message).toBe('nope');
  });

  it('gives every request an id and forwards it, so one request can be followed across services', async () => {
    const res = await request(server()).get('/children').expect(200);
    expect(res.headers['x-request-id']).toBeTruthy();
    expect(res.body.requestId).toBe(res.headers['x-request-id']);
    const kept = await request(server()).get('/children').set('x-request-id', 'my-id-1').expect(200);
    expect(kept.headers['x-request-id']).toBe('my-id-1');
  });

  it('tells the service the visitor address (x-forwarded-for)', async () => {
    const res = await request(server()).get('/children').expect(200);
    expect(res.body.forwardedFor).toBeTruthy();
  });

  it('blocks internal routes: they never leave the gateway', async () => {
    await request(server()).get('/internal/registrations/status?email=a@b.com').set('x-internal-key', 'k').expect(404);
    await request(server()).get('/internal/users/verify').expect(404);
  });

  it('answers 502 in the same error shape when a service is down', async () => {
    const res = await request(server()).get('/users').expect(502);
    expect(res.body).toMatchObject({ statusCode: 502 });
    expect(res.body.message).toMatch(/users-service is not reachable/);
  });

  it('/lessons and /grades both go to learning-service', async () => {
    for (const path of ['/lessons/plan', '/grades']) {
      const res = await request(server()).get(path).expect(502); // switched off in this test
      expect(res.body.message).toMatch(/learning-service is not reachable/);
    }
  });

  it('unknown addresses are 404 in the usual error shape', async () => {
    const res = await request(server()).get('/nothing-here').expect(404);
    expect(res.body).toMatchObject({ statusCode: 404, path: '/nothing-here' });
  });

  it('answers the browser CORS check itself, with one origin header (not the service one)', async () => {
    const pre = await request(server())
      .options('/auth/login')
      .set('Origin', 'http://localhost:3000')
      .set('Access-Control-Request-Method', 'POST')
      .expect(204);
    expect(pre.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    const res = await request(server()).get('/auth/me').set('Origin', 'http://localhost:3000').expect(200);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:3000'); // the stub sent "*"
  });

  it('GET / lists which address goes to which service', async () => {
    const res = await request(server()).get('/').expect(200);
    expect(res.body.name).toBe('api-gateway');
    const auth = res.body.routes.find((r: { service: string }) => r.service === 'auth-service');
    expect(auth).toMatchObject({ prefixes: ['/auth'], target: stub.url });
  });

  it('GET /health lists every service and says "degraded" when a required one is down', async () => {
    const res = await request(server()).get('/health').expect(200);
    expect(res.body.status).toBe('degraded'); // users-service is down
    const byName = Object.fromEntries(res.body.services.map((s: { service: string; status: string }) => [s.service, s.status]));
    expect(byName['auth-service']).toBe('up');
    expect(byName['users-service']).toBe('down');
  });

  it('forwards a live stream (SSE) piece by piece, without waiting for it to end', async () => {
    await app.listen(0);
    const port = (app.getHttpServer().address() as AddressInfo).port;
    const chunks: string[] = [];
    const firstAfterMs = await new Promise<number>((resolve, reject) => {
      const started = Date.now();
      let firstAt = 0;
      const req = http.get(
        { host: '127.0.0.1', port, path: '/notifications/stream?token=abc', headers: { accept: 'text/event-stream' } },
        (res) => {
          expect(res.headers['content-type']).toMatch(/text\/event-stream/);
          res.setEncoding('utf8');
          res.on('data', (c: string) => {
            if (!chunks.length) firstAt = Date.now() - started;
            chunks.push(c);
            if (chunks.join('').includes('request.updated')) {
              req.destroy();
              resolve(firstAt);
            }
          });
        },
      );
      req.on('error', (e) => (chunks.join('').includes('request.updated') ? resolve(firstAt) : reject(e)));
    });
    expect(chunks.join('')).toContain('event: request.created');
    expect(firstAfterMs).toBeLessThan(250); // the first event arrived before the second was even sent (at 300 ms)
    await new Promise((r) => setTimeout(r, 100));
    expect(stub.streamClosed()).toBe(true); // closing the browser connection closes the one to the service
  });
});

describe('api-gateway: all required services up, and the rate limit', () => {
  let stub: Awaited<ReturnType<typeof startStub>>;
  let app: INestApplication;

  beforeAll(async () => {
    stub = await startStub();
    const urls: Record<string, string> = {};
    for (const v of [
      'AUTH', 'USERS', 'REGISTRATION', 'NOTIFICATIONS', 'CHILDREN', 'ATTENDANCE', 'MEALS', 'NAPS', 'MESSAGING', 'REPORTS', 'ACTIVITIES', 'LEARNING',
    ]) urls[`${v}_SERVICE_URL`] = stub.url;
    app = await makeApp({ ...urls, RATE_LIMIT_PER_MINUTE: '3' });
  });

  afterAll(async () => {
    await app.close();
    stub.server.close();
  });

  it('/health says "ok" when every required service answers, and is not rate limited', async () => {
    for (let i = 0; i < 6; i++) {
      const res = await request(app.getHttpServer()).get('/health').expect(200);
      expect(res.body.status).toBe('ok');
    }
  });

  it('answers 429 after too many requests from one address', async () => {
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) codes.push((await request(app.getHttpServer()).get('/auth/me')).status);
    expect(codes.slice(0, 3)).toEqual([200, 200, 200]);
    expect(codes.slice(3)).toEqual([429, 429]);
  });
});
