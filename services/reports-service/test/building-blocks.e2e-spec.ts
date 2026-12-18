import request from 'supertest';
import { createTestApp } from './helpers/create-test-app.js';

type Operation = { summary?: string; security?: unknown[]; parameters?: { name: string; in: string }[] };
type OpenApi = { info: { title: string }; paths: Record<string, Record<string, Operation>> };

// The Swagger page at /docs is built from the controllers themselves, so these tests check that every
// route is documented, and that the "needs a token" lock is shown exactly on the routes that need one.
describe('Swagger documentation', () => {
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  let doc: OpenApi;

  beforeAll(async () => {
    ctx = await createTestApp({ swagger: true });
    doc = (await request(ctx.app.getHttpServer()).get('/docs-json').expect(200)).body as OpenApi;
  });
  afterAll(async () => {
    await ctx.app.close();
  });

  const operations = () =>
    Object.entries(doc.paths).flatMap(([path, methods]) =>
      Object.entries(methods).map(([method, op]) => ({ route: `${method.toUpperCase()} ${path}`, op })),
    );

  it('serves the page and lists every route of the service', async () => {
    await request(ctx.app.getHttpServer()).get('/docs').expect(200);
    expect(doc.info.title).toBe('reports-service');
    expect(operations().map((o) => o.route).sort()).toEqual(
      [
        'DELETE /announcements/{id}',
        'DELETE /reports/{id}',
        'GET /announcements',
        'GET /announcements/{id}',
        'GET /health',
        'GET /reports/child/{childId}',
        'GET /reports/classroom',
        'GET /reports/my-children',
        'PATCH /announcements/{id}',
        'POST /announcements',
        'PUT /reports/child/{childId}/{day}',
        'POST /webhooks/messaging',
      ].sort(),
    );
  });

  it('shows the token lock on every route except the public ones', () => {
    // The webhook has no login token: its HMAC signature is checked instead.
    const open = ['GET /announcements', 'GET /announcements/{id}', 'GET /health', 'POST /webhooks/messaging'];
    for (const { route, op } of operations()) {
      if (open.includes(route)) expect(op.security, route).toBeUndefined();
      else expect(op.security, route).toEqual([{ bearer: [] }]);
    }
  });

  it('never asks for the Authorization header in the form: the Authorize button sends it', () => {
    for (const { route, op } of operations()) {
      const headers = (op.parameters ?? []).filter((p) => p.in === 'header').map((p) => p.name.toLowerCase());
      expect(headers, route).not.toContain('authorization');
    }
  });

  it('gives every route of the API a short summary', () => {
    for (const { route, op } of operations()) {
      if (route !== 'GET /health') expect(op.summary, route).toBeTruthy();
    }
  });
});
