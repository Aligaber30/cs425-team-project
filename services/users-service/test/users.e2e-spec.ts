import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ChildrenClient } from '../src/children-client/children-client.service';
import { passwordHasherProvider } from '../src/common/password-hasher';
import { InternalUsersController } from '../src/users/internal.controller';
import { setupApp } from './setup';
import { User } from '../src/users/schemas/user.schema';
import { UsersController } from '../src/users/users.controller';
import { UsersService } from '../src/users/users.service';
import { InMemoryModel } from './in-memory-model';

describe('users-service (HTTP, in-memory database)', () => {
  let app: INestApplication;
  let jwt: JwtService;
  let adminToken: string;
  let parentToken: string;
  let parentId: string;
  const KEY = { 'x-internal-key': 'test-key' };

  const server = () => app.getHttpServer();
  const as = (token: string) => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    const model = new InMemoryModel(['email'], { classroom: '' });
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'test-secret', INTERNAL_API_KEY: 'test-key', BCRYPT_ROUNDS: 4 })],
        }),
        JwtModule.register({ global: true, secret: 'test-secret' }),
      ],
      controllers: [UsersController, InternalUsersController],
      providers: [UsersService, passwordHasherProvider, ChildrenClient, { provide: getModelToken(User.name), useValue: model }],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    jwt = app.get(JwtService);
    adminToken = jwt.sign({ sub: '64b000000000000000000001', role: 'admin', name: 'Admin' });
  });

  afterAll(() => app.close());

  it('refuses requests without a token (401) and parents on admin routes (403)', async () => {
    await request(server()).get('/users').expect(401);
    const res = await request(server())
      .post('/users')
      .set(as(jwt.sign({ sub: '64b0000000000000000000ff', role: 'parent', name: 'P' })))
      .send({ name: 'x', email: 'x@y.com', password: 'longenough', role: 'parent' })
      .expect(403);
    expect(res.body.message).toMatch(/do not have access/);
  });

  it('admin creates a user: password is hashed and never returned', async () => {
    const res = await request(server())
      .post('/users')
      .set(as(adminToken))
      .send({ name: 'Mona', email: 'Mona@Example.com', password: 'correct-horse', role: 'parent' })
      .expect(201);
    expect(res.body).toMatchObject({ name: 'Mona', email: 'mona@example.com', role: 'parent' });
    expect(res.body.id).toBeDefined();
    expect(res.body.passwordHash).toBeUndefined();
    expect(res.body.password).toBeUndefined();
    parentId = res.body.id;
    parentToken = jwt.sign({ sub: parentId, role: 'parent', name: 'Mona' });
  });

  it('rejects a duplicate email (409), a short password (400) and a bad role (400)', async () => {
    await request(server())
      .post('/users')
      .set(as(adminToken))
      .send({ name: 'Mona 2', email: 'mona@example.com', password: 'correct-horse', role: 'parent' })
      .expect(409);
    const weak = await request(server())
      .post('/users')
      .set(as(adminToken))
      .send({ name: 'W', email: 'w@example.com', password: 'short', role: 'parent' })
      .expect(400);
    expect(weak.body.message).toMatch(/at least 8/);
    await request(server()).get('/users?role=wizard').set(as(adminToken)).expect(400);
  });

  it('lists users for admin only, with an optional role filter', async () => {
    await request(server()).get('/users').set(as(parentToken)).expect(403);
    const all = await request(server()).get('/users').set(as(adminToken)).expect(200);
    expect(all.body).toHaveLength(1);
    const none = await request(server()).get('/users/role/teacher').set(as(adminToken)).expect(200);
    expect(none.body).toEqual([]);
  });

  it('lets a user read and rename only themselves', async () => {
    await request(server()).get(`/users/${parentId}`).set(as(parentToken)).expect(200);
    await request(server()).get('/users/64b0000000000000000000aa').set(as(parentToken)).expect(403);
    const renamed = await request(server())
      .patch(`/users/${parentId}`)
      .set(as(parentToken))
      .send({ name: 'Mona A.' })
      .expect(200);
    expect(renamed.body.name).toBe('Mona A.');
    await request(server())
      .patch(`/users/${parentId}`)
      .set(as(parentToken))
      .send({ role: 'admin' })
      .expect(403);
    await request(server()).get('/users/not-an-id').set(as(adminToken)).expect(400);
  });

  it('internal routes need the shared key', async () => {
    await request(server()).get('/internal/users/exists?email=mona@example.com').expect(403);
    const yes = await request(server()).get('/internal/users/exists?email=MONA@example.com').set(KEY).expect(200);
    expect(yes.body).toEqual({ exists: true });
    const no = await request(server()).get('/internal/users/exists?email=nobody@example.com').set(KEY).expect(200);
    expect(no.body).toEqual({ exists: false });
  });

  it('verifies credentials: right password, wrong password, unknown email', async () => {
    const ok = await request(server())
      .post('/internal/users/verify')
      .set(KEY)
      .send({ email: 'mona@example.com', password: 'correct-horse' })
      .expect(200);
    expect(ok.body.user).toMatchObject({ id: parentId, role: 'parent' });
    expect(ok.body.user.passwordHash).toBeUndefined();
    await request(server())
      .post('/internal/users/verify')
      .set(KEY)
      .send({ email: 'mona@example.com', password: 'wrong-password' })
      .expect(401);
    await request(server())
      .post('/internal/users/verify')
      .set(KEY)
      .send({ email: 'nobody@example.com', password: 'whatever1' })
      .expect(404);
  });

  it('creates an approved user from an already hashed password (teacher gets a classroom)', async () => {
    const res = await request(server())
      .post('/internal/users')
      .set(KEY)
      .send({ name: 'Sara', email: 'sara@example.com', passwordHash: '$2a$10$abcdefghijklmnopqrstuv', role: 'teacher', classroom: 'Bees' })
      .expect(201);
    expect(res.body).toMatchObject({ role: 'teacher', classroom: 'Bees' });
    await request(server())
      .post('/internal/users')
      .set(KEY)
      .send({ name: 'Evil', email: 'evil@example.com', passwordHash: 'x', role: 'admin' })
      .expect(400);
  });

  it('admin deletes a user: 204, then 404', async () => {
    await request(server()).delete(`/users/${parentId}`).set(as(adminToken)).expect(204);
    await request(server()).delete(`/users/${parentId}`).set(as(adminToken)).expect(404);
  });
});
