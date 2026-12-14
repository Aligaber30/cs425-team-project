import { HttpException, INestApplication, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthController } from '../src/auth/auth.controller';
import { AuthService } from '../src/auth/auth.service';
import { RegistrationClient, type RegistrationStatus } from '../src/registration-client/registration-client.service';
import { UsersClient, type PublicUser } from '../src/users-client/users-client.service';
import { setupApp } from './setup';

// A stand-in for users-service: one known user, 404 for everyone else, 401 for a wrong password.
class FakeUsersClient {
  down = false;
  async verify(email: string, password: string): Promise<PublicUser> {
    if (this.down) throw new HttpException('The users service is not reachable right now', 503);
    if (email !== 'layla@example.com') throw new NotFoundException('User not found');
    if (password !== 'my-password') throw new UnauthorizedException('Incorrect email or password');
    return { id: 'u1', name: 'Layla', email, role: 'teacher', classroom: 'Bees' };
  }
}

// A stand-in for registration-service.
class FakeRegistrationClient {
  statuses: Record<string, RegistrationStatus> = { 'waiting@example.com': 'pending', 'omar@example.com': 'rejected' };
  async statusFor(email: string): Promise<RegistrationStatus> {
    return this.statuses[email] ?? null;
  }
}

describe('auth-service (HTTP, fake users-service and registration-service)', () => {
  let app: INestApplication;
  let jwt: JwtService;
  let fakeUsers: FakeUsersClient;
  const server = () => app.getHttpServer();

  beforeAll(async () => {
    fakeUsers = new FakeUsersClient();
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        JwtModule.register({ global: true, secret: 'test-secret', signOptions: { expiresIn: '1h' } }),
      ],
      controllers: [AuthController],
      providers: [
        AuthService,
        { provide: UsersClient, useValue: fakeUsers },
        { provide: RegistrationClient, useClass: FakeRegistrationClient },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    jwt = app.get(JwtService);
  });

  afterAll(() => app.close());

  it('login: returns a token and the user; the token carries id, role and name', async () => {
    const ok = await request(server()).post('/auth/login').send({ email: 'layla@example.com', password: 'my-password' }).expect(200);
    expect(ok.body.user).toMatchObject({ role: 'teacher', name: 'Layla', classroom: 'Bees' });
    expect(JSON.stringify(ok.body)).not.toMatch(/passwordHash|\$2[aby]\$/);
    const claims = jwt.verify<{ sub: string; role: string; name: string }>(ok.body.token);
    expect(claims).toMatchObject({ sub: 'u1', role: 'teacher', name: 'Layla' });
  });

  it('login: validates the input (400)', async () => {
    await request(server()).post('/auth/login').send({ email: 'not-an-email', password: 'x' }).expect(400);
    await request(server()).post('/auth/login').send({ email: 'a@b.com' }).expect(400);
  });

  it('login: a wrong password and an unknown email both give the same 401 message', async () => {
    const wrong = await request(server()).post('/auth/login').send({ email: 'layla@example.com', password: 'wrong-pass' }).expect(401);
    const ghost = await request(server()).post('/auth/login').send({ email: 'ghost@example.com', password: 'whatever1' }).expect(401);
    expect(wrong.body.message).toBe('Incorrect email or password');
    expect(ghost.body.message).toBe('Incorrect email or password');
  });

  it('login before approval explains that the request is waiting (403)', async () => {
    const res = await request(server()).post('/auth/login').send({ email: 'waiting@example.com', password: 'my-password' }).expect(403);
    expect(res.body.message).toMatch(/waiting for admin approval/);
  });

  it('login after a rejected request says so (403)', async () => {
    const res = await request(server()).post('/auth/login').send({ email: 'omar@example.com', password: 'my-password' }).expect(403);
    expect(res.body.message).toMatch(/rejected/);
  });

  it('GET /auth/me needs a token and answers with id, role and name', async () => {
    await request(server()).get('/auth/me').expect(401);
    const token = jwt.sign({ sub: 'u1', role: 'teacher', name: 'Layla' });
    const me = await request(server()).get('/auth/me').set({ Authorization: `Bearer ${token}` }).expect(200);
    expect(me.body).toEqual({ id: 'u1', role: 'teacher', name: 'Layla' });
  });

  it('a failing users-service surfaces as an error, not a crash', async () => {
    fakeUsers.down = true;
    const res = await request(server()).post('/auth/login').send({ email: 'layla@example.com', password: 'my-password' }).expect(503);
    expect(res.body.message).toMatch(/not reachable/);
    fakeUsers.down = false;
  });
});

describe('RegistrationClient', () => {
  it('falls back to "no request" when registration-service cannot be reached', async () => {
    const http = { get: () => { throw new Error('connect ECONNREFUSED'); } };
    const config = { getOrThrow: (k: string) => (k === 'REGISTRATION_SERVICE_URL' ? 'http://127.0.0.1:1' : 'key') };
    const client = new RegistrationClient(http as never, config as never);
    await expect(client.statusFor('a@b.com')).resolves.toBeNull();
  });
});
