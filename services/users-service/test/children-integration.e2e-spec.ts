import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { createServer, type IncomingMessage, type Server } from 'http';
import type { AddressInfo } from 'net';
import request from 'supertest';
import { ChildrenClient } from '../src/children-client/children-client.service';
import { passwordHasherProvider } from '../src/common/password-hasher';
import { User } from '../src/users/schemas/user.schema';
import { UsersController } from '../src/users/users.controller';
import { UsersService } from '../src/users/users.service';
import { InMemoryModel } from './in-memory-model';
import { setupApp } from './setup';

// Integration with Hala's children-service: a parent who still has children cannot be deleted.
// A small fake children-service (a real HTTP server) stands in for the real one.
describe('users-service + children-service (deleting a parent)', () => {
  let fake: Server;
  let fakeUrl: string;
  let childrenOf: Record<string, number> = {};
  let fakeDown = false;
  const seen: { url?: string; auth?: string }[] = [];

  async function build(childrenUrl?: string) {
    const model = new InMemoryModel(['email'], { classroom: '' });
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JWT_SECRET: 'test-secret',
              INTERNAL_API_KEY: 'test-key',
              BCRYPT_ROUNDS: 4,
              CHILDREN_SERVICE_TIMEOUT_MS: 800,
              ...(childrenUrl ? { CHILDREN_SERVICE_URL: childrenUrl } : {}),
            }),
          ],
        }),
        JwtModule.register({ global: true, secret: 'test-secret' }),
      ],
      controllers: [UsersController],
      providers: [UsersService, passwordHasherProvider, ChildrenClient, { provide: getModelToken(User.name), useValue: model }],
    }).compile();
    const app: INestApplication = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    const jwt = app.get(JwtService);
    const admin = `Bearer ${jwt.sign({ sub: '64b000000000000000000001', role: 'admin', name: 'Admin' })}`;
    const create = async (role: string, email: string) => {
      const res = await request(app.getHttpServer())
        .post('/users')
        .set('Authorization', admin)
        .send({ name: `${role} ${email}`, email, password: 'longenough', role })
        .expect(201);
      return res.body._id ?? res.body.id;
    };
    return { app, admin, create };
  }

  beforeAll(async () => {
    fake = createServer((req: IncomingMessage, res) => {
      seen.push({ url: req.url, auth: req.headers.authorization });
      if (fakeDown) {
        res.statusCode = 500;
        return res.end('{}');
      }
      const m = /^\/children\/parent\/([^/?]+)/.exec(req.url ?? '');
      const n = m ? (childrenOf[m[1]] ?? 0) : 0;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(Array.from({ length: n }, (_, i) => ({ _id: String(i), name: `Child ${i}` }))));
    });
    await new Promise<void>((ok) => fake.listen(0, '127.0.0.1', ok));
    fakeUrl = `http://127.0.0.1:${(fake.address() as AddressInfo).port}`;
  });

  afterAll(() => new Promise<void>((ok) => fake.close(() => ok())));
  beforeEach(() => {
    childrenOf = {};
    fakeDown = false;
    seen.length = 0;
  });

  it('refuses to delete a parent who still has children (409) and keeps the account', async () => {
    const { app, admin, create } = await build(fakeUrl);
    const parentId = await create('parent', 'p1@example.com');
    childrenOf[parentId] = 2;
    const res = await request(app.getHttpServer()).delete(`/users/${parentId}`).set('Authorization', admin).expect(409);
    expect(res.body.message).toMatch(/still has 2 children/);
    await request(app.getHttpServer()).get(`/users/${parentId}`).set('Authorization', admin).expect(200);
    await app.close();
  });

  it("forwards the admin's own login token to children-service", async () => {
    const { app, admin, create } = await build(fakeUrl);
    const parentId = await create('parent', 'p2@example.com');
    await request(app.getHttpServer()).delete(`/users/${parentId}`).set('Authorization', admin).expect(204);
    expect(seen).toEqual([{ url: `/children/parent/${parentId}`, auth: admin }]);
    await app.close();
  });

  it('deletes a parent with no children (204)', async () => {
    const { app, admin, create } = await build(fakeUrl);
    const parentId = await create('parent', 'p3@example.com');
    await request(app.getHttpServer()).delete(`/users/${parentId}`).set('Authorization', admin).expect(204);
    await request(app.getHttpServer()).get(`/users/${parentId}`).set('Authorization', admin).expect(404);
    await app.close();
  });

  it('does not ask children-service about teachers', async () => {
    const { app, admin, create } = await build(fakeUrl);
    const teacherId = await create('teacher', 't1@example.com');
    await request(app.getHttpServer()).delete(`/users/${teacherId}`).set('Authorization', admin).expect(204);
    expect(seen).toHaveLength(0);
    await app.close();
  });

  it('answers 503 and keeps the parent when children-service fails', async () => {
    const { app, admin, create } = await build(fakeUrl);
    const parentId = await create('parent', 'p4@example.com');
    fakeDown = true;
    const res = await request(app.getHttpServer()).delete(`/users/${parentId}`).set('Authorization', admin).expect(503);
    expect(res.body.message).toMatch(/Could not check/);
    fakeDown = false;
    await request(app.getHttpServer()).get(`/users/${parentId}`).set('Authorization', admin).expect(200);
    await app.close();
  });

  it('answers 503 when children-service is not running at all', async () => {
    const { app, admin, create } = await build('http://127.0.0.1:9');
    const parentId = await create('parent', 'p5@example.com');
    await request(app.getHttpServer()).delete(`/users/${parentId}`).set('Authorization', admin).expect(503);
    await app.close();
  });

  it('skips the check when CHILDREN_SERVICE_URL is not set', async () => {
    const { app, admin, create } = await build(undefined);
    const parentId = await create('parent', 'p6@example.com');
    await request(app.getHttpServer()).delete(`/users/${parentId}`).set('Authorization', admin).expect(204);
    expect(seen).toHaveLength(0);
    await app.close();
  });
});
