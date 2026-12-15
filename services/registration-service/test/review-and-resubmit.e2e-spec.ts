import { ConflictException, HttpException, INestApplication, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import http from 'node:http';
import request from 'supertest';
import { passwordHasherProvider } from '../src/common/password-hasher';
import { AlertsService } from '../src/requests/alerts.service';
import { InternalRegistrationsController } from '../src/requests/internal.controller';
import { RequestsController } from '../src/requests/requests.controller';
import { RequestsService } from '../src/requests/requests.service';
import { RegistrationRequest } from '../src/requests/schemas/registration-request.schema';
import { UsersClient, type NewUser, type PublicUser } from '../src/users-client/users-client.service';
import { InMemoryModel } from './in-memory-model';
import { setupApp } from './setup';

// A stand-in for users-service (same behaviour as in registration.e2e-spec.ts).
class FakeUsersClient {
  users: (PublicUser & { passwordHash: string })[] = [];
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
    if (this.users.some((u) => u.email === data.email)) throw new ConflictException('exists');
    const user = { id: `u${this.users.length + 1}`, classroom: '', ...data };
    this.users.push(user as never);
    const { passwordHash: _hash, ...pub } = user as PublicUser & { passwordHash: string };
    return pub;
  }
}

describe('registration-service: review trail, rejection reason and resubmit', () => {
  let app: INestApplication;
  let fakeUsers: FakeUsersClient;
  let monaToken: string; // admin "Mona"
  let samiToken: string; // a second admin, "Sami"
  const server = () => app.getHttpServer();
  const as = (t: string) => ({ Authorization: `Bearer ${t}` });
  const internal = { 'x-internal-key': 'internal-secret' };
  const signUp = (name: string, email: string, role: 'parent' | 'teacher' = 'parent', password = 'first-password') =>
    request(server()).post('/registrations').send({ name, email, password, role }).expect(201).then((r) => r.body.request.id as string);

  beforeAll(async () => {
    fakeUsers = new FakeUsersClient();
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, load: [() => ({ JWT_SECRET: 'test-secret', BCRYPT_ROUNDS: 4, INTERNAL_API_KEY: 'internal-secret' })] }),
        JwtModule.register({ global: true, secret: 'test-secret', signOptions: { expiresIn: '1h' } }),
      ],
      controllers: [RequestsController, InternalRegistrationsController],
      providers: [
        RequestsService,
        AlertsService,
        passwordHasherProvider,
        { provide: UsersClient, useValue: fakeUsers },
        {
          provide: getModelToken(RegistrationRequest.name),
          useValue: new InMemoryModel([], {
            status: 'pending',
            classroom: '',
            reviewedAt: null,
            reviewedBy: null,
            reviewedByName: null,
            rejectionReason: '',
            resubmitCount: 0,
            resubmittedAt: null,
          }),
        },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    const jwt = app.get(JwtService);
    monaToken = jwt.sign({ sub: '64b000000000000000000001', role: 'admin', name: 'Mona' });
    samiToken = jwt.sign({ sub: '64b000000000000000000009', role: 'admin', name: 'Sami' });
  });

  afterAll(() => app.close());

  describe('review trail', () => {
    it('approving saves who approved it and when', async () => {
      const id = await signUp('Hana', 'hana@example.com');
      const before = Date.now();
      const res = await request(server()).patch(`/registrations/${id}/approve`).set(as(monaToken)).send({}).expect(200);
      expect(res.body).toMatchObject({ status: 'approved', reviewedBy: '64b000000000000000000001', reviewedByName: 'Mona' });
      expect(new Date(res.body.reviewedAt).getTime()).toBeGreaterThanOrEqual(before);
      const list = await request(server()).get('/registrations?status=approved').set(as(samiToken)).expect(200);
      expect(list.body.find((r: { id: string }) => r.id === id)).toMatchObject({ reviewedByName: 'Mona' });
    });

    it('with two admins, the one who decides is the one saved', async () => {
      const id = await signUp('Khaled', 'khaled@example.com');
      const res = await request(server()).patch(`/registrations/${id}/reject`).set(as(samiToken)).send({ reason: 'Please use your school email address' }).expect(200);
      expect(res.body).toMatchObject({ status: 'rejected', reviewedByName: 'Sami', reviewedBy: '64b000000000000000000009' });
      expect(res.body.reviewedAt).toBeTruthy();
    });

    it('a request that was not reviewed yet has no reviewer', async () => {
      const id = await signUp('Dina', 'dina@example.com');
      const list = await request(server()).get('/registrations?status=pending').set(as(monaToken)).expect(200);
      expect(list.body.find((r: { id: string }) => r.id === id)).toMatchObject({ reviewedBy: null, reviewedByName: null, reviewedAt: null });
    });
  });

  describe('rejection reason', () => {
    it('is saved with the rejection and may be left out', async () => {
      const a = await signUp('Reem', 'reem@example.com');
      const withReason = await request(server()).patch(`/registrations/${a}/reject`).set(as(monaToken)).send({ reason: '  Your details are incomplete or unclear ' }).expect(200);
      expect(withReason.body.rejectionReason).toBe('Your details are incomplete or unclear');
      const b = await signUp('Sara', 'sara@example.com');
      const without = await request(server()).patch(`/registrations/${b}/reject`).set(as(monaToken)).expect(200);
      expect(without.body.rejectionReason).toBe('');
    });

    it('is limited to 200 characters', async () => {
      const id = await signUp('Tarek', 'tarek@example.com');
      await request(server()).patch(`/registrations/${id}/reject`).set(as(monaToken)).send({ reason: 'x'.repeat(201) }).expect(400);
      await request(server()).patch(`/registrations/${id}/reject`).set(as(monaToken)).send({ reason: 'x'.repeat(200) }).expect(200);
    });
  });

  describe('POST /registrations/status (the applicant checks their own request)', () => {
    let rejectedId: string;
    beforeAll(async () => {
      rejectedId = await signUp('Layan', 'layan@example.com', 'parent', 'layan-password');
      await request(server()).patch(`/registrations/${rejectedId}/reject`).set(as(monaToken)).send({ reason: 'Please use your school email address' });
      await signUp('Malak', 'malak@example.com', 'teacher', 'malak-password');
    });

    it('shows the reason to the owner only', async () => {
      const res = await request(server()).post('/registrations/status').send({ email: 'Layan@Example.com', password: 'layan-password' }).expect(200);
      expect(res.body).toEqual({
        status: 'rejected',
        name: 'Layan',
        email: 'layan@example.com',
        role: 'parent',
        rejectionReason: 'Please use your school email address',
        resubmitCount: 0,
      });
    });

    it('answers a pending request without a reason', async () => {
      const res = await request(server()).post('/registrations/status').send({ email: 'malak@example.com', password: 'malak-password' }).expect(200);
      expect(res.body).toMatchObject({ status: 'pending', rejectionReason: '' });
    });

    it('wrong password and unknown email get the same 401 (nothing to learn)', async () => {
      const wrong = await request(server()).post('/registrations/status').send({ email: 'layan@example.com', password: 'not-the-password' }).expect(401);
      const unknown = await request(server()).post('/registrations/status').send({ email: 'nobody@example.com', password: 'layan-password' }).expect(401);
      expect(wrong.body.message).toBe('Incorrect email or password');
      expect(unknown.body.message).toBe(wrong.body.message);
    });

    it('validates the body', async () => {
      await request(server()).post('/registrations/status').send({ email: 'bad', password: 'x' }).expect(400);
      await request(server()).post('/registrations/status').send({ email: 'layan@example.com' }).expect(400);
    });
  });

  describe('POST /registrations/resubmit', () => {
    it('a rejected applicant fixes the email and goes back to pending, with a live alert', async () => {
      const id = await signUp('Yara', 'yara@gmail.com', 'teacher', 'yara-password');
      await request(server()).patch(`/registrations/${id}/reject`).set(as(monaToken)).send({ reason: 'Please use your school email address' }).expect(200);
      expect(
        (await request(server()).get('/internal/registrations/status?email=yara@gmail.com').set(internal).expect(200)).body,
      ).toEqual({ status: 'rejected' });

      await app.listen(0);
      const port = (app.getHttpServer().address() as { port: number }).port;
      let giveUp: NodeJS.Timeout;
      const received = await new Promise<string>((resolve, reject) => {
        const req = http.get(`http://127.0.0.1:${port}/registrations/stream?token=${monaToken}`, (res) => {
          let body = '';
          res.on('data', (chunk) => {
            body += chunk.toString();
            if (body.includes('request.resubmitted')) {
              req.destroy();
              resolve(body);
            }
          });
          setTimeout(() => {
            void request(`http://127.0.0.1:${port}`)
              .post('/registrations/resubmit')
              .send({ email: 'yara@gmail.com', password: 'yara-password', name: 'Yara Hassan', role: 'teacher', newEmail: 'Yara@School.edu' })
              .end(() => undefined);
          }, 100);
        });
        req.on('error', (e) => ((e as NodeJS.ErrnoException).code === 'ECONNRESET' ? undefined : reject(e)));
        giveUp = setTimeout(() => reject(new Error('no event within 4 s')), 4000);
      }).finally(() => clearTimeout(giveUp));
      expect(received).toMatch(/event: request\.resubmitted/);
      expect(received).toMatch(/yara@school\.edu/);
      expect(received).not.toMatch(/passwordHash/);

      const status = await request(server()).post('/registrations/status').send({ email: 'yara@school.edu', password: 'yara-password' }).expect(200);
      expect(status.body).toMatchObject({ status: 'pending', name: 'Yara Hassan', email: 'yara@school.edu', rejectionReason: '', resubmitCount: 1 });
      expect((await request(server()).get('/internal/registrations/status?email=yara@school.edu').set(internal)).body).toEqual({ status: 'pending' });
      // one request, not two: the old email has nothing left
      expect((await request(server()).get('/internal/registrations/status?email=yara@gmail.com').set(internal)).body).toEqual({ status: null });

      const shown = await request(server()).get('/registrations?status=pending').set(as(samiToken)).expect(200);
      expect(shown.body.find((r: { id: string }) => r.id === id)).toMatchObject({
        status: 'pending',
        reviewedBy: null,
        reviewedByName: null,
        reviewedAt: null,
        resubmitCount: 1,
        rejectionReason: 'Please use your school email address', // kept, so the next admin sees what was wrong before
      });
    });

    it('after approval the applicant can log in with the new email and the old password', async () => {
      const list = await request(server()).get('/registrations?status=pending').set(as(monaToken)).expect(200);
      const id = list.body.find((r: { email: string }) => r.email === 'yara@school.edu').id;
      await request(server()).patch(`/registrations/${id}/approve`).set(as(samiToken)).send({ classroom: 'Bees' }).expect(200);
      await expect(fakeUsers.verify('yara@school.edu', 'yara-password')).resolves.toMatchObject({ name: 'Yara Hassan', role: 'teacher', classroom: 'Bees' });
    });

    it('a new password can be set while resubmitting, and the old one stops working', async () => {
      const id = await signUp('Nada', 'nada@example.com', 'parent', 'old-password');
      await request(server()).patch(`/registrations/${id}/reject`).set(as(monaToken)).send({ reason: 'Other' }).expect(200);
      await request(server())
        .post('/registrations/resubmit')
        .send({ email: 'nada@example.com', password: 'old-password', name: 'Nada', role: 'parent', newPassword: 'brand-new-password' })
        .expect(200);
      await request(server()).post('/registrations/status').send({ email: 'nada@example.com', password: 'old-password' }).expect(401);
      await request(server()).post('/registrations/status').send({ email: 'nada@example.com', password: 'brand-new-password' }).expect(200);
    });

    it('needs the right password (401) and a valid body (400)', async () => {
      const id = await signUp('Omar', 'omar@example.com', 'parent', 'omar-password');
      await request(server()).patch(`/registrations/${id}/reject`).set(as(monaToken)).send({}).expect(200);
      const body = { email: 'omar@example.com', password: 'omar-password', name: 'Omar', role: 'parent' };
      await request(server()).post('/registrations/resubmit').send({ ...body, password: 'wrong-password' }).expect(401);
      await request(server()).post('/registrations/resubmit').send({ ...body, role: 'admin' }).expect(400);
      await request(server()).post('/registrations/resubmit').send({ ...body, name: '' }).expect(400);
      await request(server()).post('/registrations/resubmit').send({ ...body, name: 'x'.repeat(81) }).expect(400);
      await request(server()).post('/registrations/resubmit').send({ ...body, newEmail: 'not-an-email' }).expect(400);
      await request(server()).post('/registrations/resubmit').send({ ...body, newPassword: 'short' }).expect(400);
      await request(server()).post('/registrations/resubmit').send(body).expect(200);
    });

    it('only a rejected request can be sent again', async () => {
      const pendingId = await signUp('Pending Pat', 'pat@example.com', 'parent', 'pat-password');
      const body = { email: 'pat@example.com', password: 'pat-password', name: 'Pat', role: 'parent' };
      const waiting = await request(server()).post('/registrations/resubmit').send(body).expect(400);
      expect(waiting.body.message).toMatch(/already waiting/);
      await request(server()).patch(`/registrations/${pendingId}/approve`).set(as(monaToken)).send({}).expect(200);
      const approved = await request(server()).post('/registrations/resubmit').send(body).expect(400);
      expect(approved.body.message).toMatch(/approved/);
    });

    it('the corrected email must be free (409 if it has an account or is already waiting)', async () => {
      const id = await signUp('Rana', 'rana@example.com', 'parent', 'rana-password');
      await request(server()).patch(`/registrations/${id}/reject`).set(as(monaToken)).send({}).expect(200);
      await signUp('Someone Else', 'taken@example.com'); // waiting for approval
      const body = { email: 'rana@example.com', password: 'rana-password', name: 'Rana', role: 'parent' };
      await request(server()).post('/registrations/resubmit').send({ ...body, newEmail: 'taken@example.com' }).expect(409);
      await request(server()).post('/registrations/resubmit').send({ ...body, newEmail: 'hana@example.com' }).expect(409); // Hana has an account (approved above)
      await request(server()).post('/registrations/resubmit').send({ ...body, newEmail: 'free@example.com' }).expect(200);
    });
  });
});
