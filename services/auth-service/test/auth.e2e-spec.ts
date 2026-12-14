import { ConflictException, HttpException, INestApplication, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import http from 'node:http';
import request from 'supertest';
import { passwordHasherProvider } from '../src/common/password-hasher';
import { AuthController } from '../src/auth/auth.controller';
import { AuthService } from '../src/auth/auth.service';
import { AlertsService } from '../src/requests/alerts.service';
import { RequestsController } from '../src/requests/requests.controller';
import { RequestsService } from '../src/requests/requests.service';
import { RegistrationRequest } from '../src/requests/schemas/registration-request.schema';
import { UsersClient, type NewUser, type PublicUser } from '../src/users-client/users-client.service';
import { InMemoryModel } from './in-memory-model';
import { setupApp } from './setup';

// A stand-in for users-service that behaves like the real one (hashes, 404, 401, 409).
class FakeUsersClient {
  users: (PublicUser & { passwordHash: string })[] = [];
  down = false;
  async exists(email: string) {
    return this.users.some((u) => u.email === email);
  }
  async verify(email: string, password: string): Promise<PublicUser> {
    const u = this.users.find((x) => x.email === email.toLowerCase());
    if (!u) throw new NotFoundException('User not found');
    if (!(await bcrypt.compare(password, u.passwordHash))) throw new UnauthorizedException('Incorrect email or password');
    const { passwordHash: _hash, ...pub } = u;
    return pub;
  }
  async create(data: NewUser): Promise<PublicUser> {
    if (this.down) throw new HttpException('The users service is not reachable right now', 503);
    if (this.users.some((u) => u.email === data.email)) throw new ConflictException('exists');
    const user = { id: `u${this.users.length + 1}`, classroom: '', ...data };
    this.users.push(user as never);
    const { passwordHash: _hash, ...pub } = user as PublicUser & { passwordHash: string };
    return pub;
  }
}

describe('auth-service (HTTP, fake users-service and in-memory database)', () => {
  let app: INestApplication;
  let jwt: JwtService;
  let fakeUsers: FakeUsersClient;
  let adminToken: string;
  let parentToken: string;
  const server = () => app.getHttpServer();
  const as = (t: string) => ({ Authorization: `Bearer ${t}` });
  let requestId: string;

  beforeAll(async () => {
    fakeUsers = new FakeUsersClient();
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, load: [() => ({ JWT_SECRET: 'test-secret', BCRYPT_ROUNDS: 4 })] }),
        JwtModule.register({ global: true, secret: 'test-secret', signOptions: { expiresIn: '1h' } }),
      ],
      controllers: [AuthController, RequestsController],
      providers: [
        AuthService,
        RequestsService,
        AlertsService,
        passwordHasherProvider,
        { provide: UsersClient, useValue: fakeUsers },
        { provide: getModelToken(RegistrationRequest.name), useValue: new InMemoryModel([], { status: 'pending', classroom: '', reviewedAt: null, reviewedBy: null }) },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    jwt = app.get(JwtService);
    adminToken = jwt.sign({ sub: '64b000000000000000000001', role: 'admin', name: 'Admin' });
    parentToken = jwt.sign({ sub: '64b000000000000000000002', role: 'parent', name: 'P' });
    fakeUsers.users.push({
      id: '64b000000000000000000001',
      name: 'Admin',
      email: 'admin@wws.test',
      role: 'admin',
      classroom: '',
      passwordHash: await bcrypt.hash('admin-password', 4),
    });
  });

  afterAll(() => app.close());

  it('register: validates input and rejects admin sign-up', async () => {
    await request(server()).post('/auth/register').send({ name: 'A', email: 'bad', password: 'longenough', role: 'parent' }).expect(400);
    const adminTry = await request(server())
      .post('/auth/register')
      .send({ name: 'A', email: 'a@x.com', password: 'longenough', role: 'admin' })
      .expect(400);
    expect(adminTry.body.message).toMatch(/parent or teacher/);
    await request(server()).post('/auth/register').send({ name: 'A', email: 'a@x.com', password: 'short', role: 'parent' }).expect(400);
  });

  it('register: creates a pending request without leaking the password, and blocks duplicates', async () => {
    const res = await request(server())
      .post('/auth/register')
      .send({ name: 'Layla', email: 'Layla@Example.com', password: 'my-password', role: 'teacher' })
      .expect(201);
    expect(res.body.pending).toBe(true);
    expect(res.body.request).toMatchObject({ email: 'layla@example.com', status: 'pending', role: 'teacher' });
    expect(res.body.request.passwordHash).toBeUndefined();
    requestId = res.body.request.id;
    await request(server())
      .post('/auth/register')
      .send({ name: 'Layla', email: 'layla@example.com', password: 'my-password', role: 'teacher' })
      .expect(409);
    await request(server())
      .post('/auth/register')
      .send({ name: 'Admin', email: 'admin@wws.test', password: 'my-password', role: 'parent' })
      .expect(409);
  });

  it('login before approval explains that the request is pending (403)', async () => {
    const res = await request(server()).post('/auth/login').send({ email: 'layla@example.com', password: 'my-password' }).expect(403);
    expect(res.body.message).toMatch(/waiting for admin approval/);
  });

  it('only admins can list, approve or reject requests', async () => {
    await request(server()).get('/auth/requests').expect(401);
    await request(server()).get('/auth/requests').set(as(parentToken)).expect(403);
    await request(server()).patch(`/auth/requests/${requestId}/approve`).set(as(parentToken)).send({}).expect(403);
    const list = await request(server()).get('/auth/requests?status=pending').set(as(adminToken)).expect(200);
    expect(list.body).toHaveLength(1);
    await request(server()).get('/auth/requests?status=nope').set(as(adminToken)).expect(400);
  });

  it('approving a teacher needs a classroom, then creates the user', async () => {
    const missing = await request(server()).patch(`/auth/requests/${requestId}/approve`).set(as(adminToken)).send({}).expect(400);
    expect(missing.body.message).toMatch(/classroom is required/);
    const ok = await request(server())
      .patch(`/auth/requests/${requestId}/approve`)
      .set(as(adminToken))
      .send({ classroom: 'Bees' })
      .expect(200);
    expect(ok.body).toMatchObject({ status: 'approved', classroom: 'Bees', reviewedBy: '64b000000000000000000001' });
    expect(fakeUsers.users.find((u) => u.email === 'layla@example.com')).toMatchObject({ role: 'teacher', classroom: 'Bees' });
    await request(server()).patch(`/auth/requests/${requestId}/approve`).set(as(adminToken)).send({ classroom: 'Bees' }).expect(400);
    await request(server()).patch('/auth/requests/nope/approve').set(as(adminToken)).send({}).expect(400);
  });

  it('login: returns a token and user, never the hash; wrong password and unknown email give 401', async () => {
    const ok = await request(server()).post('/auth/login').send({ email: 'layla@example.com', password: 'my-password' }).expect(200);
    expect(ok.body.user).toMatchObject({ role: 'teacher', name: 'Layla', classroom: 'Bees' });
    expect(JSON.stringify(ok.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
    const claims = jwt.verify<{ sub: string; role: string; name: string }>(ok.body.token);
    expect(claims).toMatchObject({ role: 'teacher', name: 'Layla', sub: ok.body.user.id });
    await request(server()).post('/auth/login').send({ email: 'layla@example.com', password: 'wrong-pass' }).expect(401);
    const ghost = await request(server()).post('/auth/login').send({ email: 'ghost@example.com', password: 'whatever1' }).expect(401);
    expect(ghost.body.message).toBe('Incorrect email or password');
    const me = await request(server()).get('/auth/me').set(as(ok.body.token)).expect(200);
    expect(me.body).toMatchObject({ role: 'teacher', name: 'Layla' });
  });

  it('rejecting a request makes login say it was rejected (403)', async () => {
    const reg = await request(server())
      .post('/auth/register')
      .send({ name: 'Omar', email: 'omar@example.com', password: 'my-password', role: 'parent' })
      .expect(201);
    await request(server()).patch(`/auth/requests/${reg.body.request.id}/reject`).set(as(adminToken)).expect(200);
    const res = await request(server()).post('/auth/login').send({ email: 'omar@example.com', password: 'my-password' }).expect(403);
    expect(res.body.message).toMatch(/rejected/);
    await request(server()).delete(`/auth/requests/${reg.body.request.id}`).set(as(adminToken)).expect(204);
    await request(server()).delete(`/auth/requests/${reg.body.request.id}`).set(as(adminToken)).expect(404);
  });

  it('a failing users-service surfaces as an error, not a crash', async () => {
    const reg = await request(server())
      .post('/auth/register')
      .send({ name: 'Nour', email: 'nour@example.com', password: 'my-password', role: 'parent' })
      .expect(201);
    fakeUsers.down = true;
    const res = await request(server()).patch(`/auth/requests/${reg.body.request.id}/approve`).set(as(adminToken)).send({}).expect(503);
    expect(res.body.message).toMatch(/not reachable/);
    fakeUsers.down = false;
  });

  it('live stream: needs an admin token in ?token= and pushes a new request as it arrives', async () => {
    await request(server()).get('/auth/requests/stream').expect(401);
    await request(server()).get(`/auth/requests/stream?token=${parentToken}`).expect(403);

    await app.listen(0);
    const port = (app.getHttpServer().address() as { port: number }).port;
    let giveUp: NodeJS.Timeout;
    const received = await new Promise<string>((resolve, reject) => {
      const req = http.get(`http://127.0.0.1:${port}/auth/requests/stream?token=${adminToken}`, (res) => {
        expect(res.statusCode).toBe(200);
        expect(res.headers['content-type']).toMatch(/text\/event-stream/);
        let body = '';
        res.on('data', (chunk) => {
          body += chunk.toString();
          if (body.includes('request.created')) {
            req.destroy();
            resolve(body);
          }
        });
        // the connection is open: now a parent signs up
        setTimeout(() => {
          void request(`http://127.0.0.1:${port}`)
            .post('/auth/register')
            .send({ name: 'Live', email: 'live@example.com', password: 'my-password', role: 'parent' })
            .end(() => undefined);
        }, 100);
      });
      req.on('error', (e) => (e as NodeJS.ErrnoException).code === 'ECONNRESET' ? undefined : reject(e));
      giveUp = setTimeout(() => reject(new Error('no event within 4 s')), 4000);
    }).finally(() => clearTimeout(giveUp));
    expect(received).toMatch(/event: request\.created/);
    expect(received).toMatch(/live@example\.com/);
    expect(received).not.toMatch(/passwordHash/);
  });
});
