import { INestApplication } from '@nestjs/common';
import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { bearer, createTestApp } from './helpers/create-test-app.js';

// Integration with Shahd's users-service: adding a child (or changing its parent) asks
// users-service GET /users/:id whether parentId is a parent account. users-service is played
// by a small fake on a real port, so the HTTP call, the passed-on token and every answer
// are tested for real.
const accounts: Record<string, { id: string; role: string; name: string }> = {
  'parent-1': { id: 'parent-1', role: 'parent', name: 'Mona' },
  'parent-2': { id: 'parent-2', role: 'parent', name: 'Omar Sr.' },
  'teacher-1': { id: 'teacher-1', role: 'teacher', name: 'Ms. Sara' },
};

const child = { code: 'TEST-P1', name: 'Layla', age: 4, parentId: 'parent-1', classroom: 'Butterflies' };

describe('parent check with users-service (e2e)', () => {
  let users: Server;
  let usersUrl: string;
  let seen: IncomingMessage[];
  let app: INestApplication<App>;
  let http: ReturnType<typeof request.agent>;

  beforeAll(async () => {
    users = createServer((req, res) => {
      seen.push(req);
      const id = decodeURIComponent(req.url?.replace(/^\/users\//, '') ?? '');
      const account = accounts[id];
      res.setHeader('Content-Type', 'application/json');
      if (req.url === '/users/boom') {
        res.statusCode = 500;
        res.end('{}');
      } else if (account) {
        res.end(JSON.stringify(account));
      } else {
        res.statusCode = 404;
        res.end(JSON.stringify({ statusCode: 404, message: 'User not found' }));
      }
    });
    await new Promise<void>((resolve) => users.listen(0, '127.0.0.1', resolve));
    usersUrl = `http://127.0.0.1:${(users.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => users.close(resolve));
  });

  beforeEach(async () => {
    seen = [];
    ({ app } = await createTestApp({ usersServiceUrl: usersUrl }));
    http = request.agent(app.getHttpServer()).set('Authorization', bearer('admin'));
  });

  afterEach(async () => {
    await app.close();
  });

  it('creates the child when parentId is a parent account, passing the admin token on', async () => {
    const res = await http.post('/children').send(child).expect(201);
    expect(res.body.parentId).toBe('parent-1');
    expect(seen).toHaveLength(1);
    expect(seen[0].url).toBe('/users/parent-1');
    expect(seen[0].headers.authorization).toBe(bearer('admin'));
  });

  it('refuses a teacher account as parent with 400 and saves nothing', async () => {
    const res = await http.post('/children').send({ ...child, parentId: 'teacher-1' }).expect(400);
    expect(res.body.message).toBe('parentId teacher-1 is a teacher account, not a parent');
    await http.get('/children').expect(200, []);
  });

  it('refuses an unknown parentId with 400', async () => {
    const res = await http.post('/children').send({ ...child, parentId: 'nobody' }).expect(400);
    expect(res.body.message).toBe('No parent account with id nobody');
  });

  it('checks again only when an update changes the parent', async () => {
    const { body } = await http.post('/children').send(child).expect(201);
    seen = [];
    await http.patch(`/children/${body._id}`).send({ age: 5 }).expect(200);
    expect(seen).toHaveLength(0);
    await http.patch(`/children/${body._id}`).send({ parentId: 'parent-2' }).expect(200);
    await http.patch(`/children/${body._id}`).send({ parentId: 'teacher-1' }).expect(400);
    expect(seen.map((r) => r.url)).toEqual(['/users/parent-2', '/users/teacher-1']);
    const after = await http.get(`/children/${body._id}`).expect(200);
    expect(after.body.parentId).toBe('parent-2');
  });

  it('answers 502 when users-service fails', async () => {
    await http.post('/children').send({ ...child, parentId: 'boom' }).expect(502);
  });

  it('answers 503 when users-service is not running', async () => {
    await app.close();
    ({ app } = await createTestApp({ usersServiceUrl: 'http://127.0.0.1:1' }));
    const res = await request(app.getHttpServer())
      .post('/children')
      .set('Authorization', bearer('admin'))
      .send(child)
      .expect(503);
    expect(res.body.message).toMatch(/users-service is not reachable/);
  });
});
