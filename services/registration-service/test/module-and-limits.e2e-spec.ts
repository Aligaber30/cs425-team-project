import { HttpService } from '@nestjs/axios';
import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { RequestsController } from '../src/requests/requests.controller';
import { NotificationsClient } from '../src/notifications-client/notifications-client.service';
import { RequestsService } from '../src/requests/requests.service';
import { UsersClient } from '../src/users-client/users-client.service';
import { UsersClientModule } from '../src/users-client/users-client.module';
import { setupApp } from './setup';

describe('dynamic module, lifecycle hook and sign-up rate limit', () => {
  it('UsersClientModule.register() passes its options on (dynamic module)', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), UsersClientModule.register({ timeoutMs: 1234 })] }).compile();
    expect(moduleRef.get(UsersClient)).toBeDefined();
    expect(moduleRef.get(HttpService).axiosRef.defaults.timeout).toBe(1234);
    await moduleRef.close();
  });

  describe('NotificationsClient (reports to notifications-service)', () => {
    const makeClient = (env: Record<string, string>) => new NotificationsClient({ get: (k: string) => env[k] } as never);
    const originalFetch = global.fetch;
    afterEach(() => {
      global.fetch = originalFetch;
    });

    it('is switched off without NOTIFICATIONS_SERVICE_URL (no call is made)', async () => {
      const fetchMock = jest.fn();
      global.fetch = fetchMock as never;
      await makeClient({}).report('request.created', { name: 'A' });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('sends the secret key and a readable title', async () => {
      const fetchMock = jest.fn().mockResolvedValue({ ok: true });
      global.fetch = fetchMock as never;
      await makeClient({ NOTIFICATIONS_SERVICE_URL: 'http://n:4012/', INTERNAL_API_KEY: 'k' }).report('request.created', { name: 'Mona', role: 'parent' });
      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('http://n:4012/internal/notifications');
      expect(init.headers['x-internal-key']).toBe('k');
      expect(JSON.parse(init.body)).toMatchObject({ kind: 'request.created', title: 'New parent sign-up: Mona' });
    });

    it('never fails the sign-up when notifications-service is down or answers an error', async () => {
      const client = makeClient({ NOTIFICATIONS_SERVICE_URL: 'http://n:4012' });
      global.fetch = jest.fn().mockRejectedValue(new Error('connect ECONNREFUSED')) as never;
      await expect(client.report('request.updated', { name: 'A', role: 'teacher', status: 'approved' })).resolves.toBeUndefined();
      global.fetch = jest.fn().mockResolvedValue({ ok: false, status: 500 }) as never;
      await expect(client.report('request.updated', { name: 'A', status: 'rejected' })).resolves.toBeUndefined();
    });
  });

  describe('POST /registrations rate limit', () => {
    let app: INestApplication;

    beforeAll(async () => {
      const moduleRef = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
          JwtModule.register({ global: true, secret: 'test-secret' }),
          ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
        ],
        controllers: [RequestsController],
        providers: [
          { provide: APP_GUARD, useClass: ThrottlerGuard },
          { provide: RequestsService, useValue: { register: async () => ({ id: 'r1' }) } },
        ],
      }).compile();
      app = moduleRef.createNestApplication();
      setupApp(app);
      await app.init();
    });

    afterAll(() => app.close());

    it('allows 10 sign-up requests a minute, then answers 429', async () => {
      const codes: number[] = [];
      for (let i = 0; i < 12; i++) {
        codes.push((await request(app.getHttpServer()).post('/registrations').send({ name: 'A', email: 'a@b.com', password: 'longenough', role: 'parent' })).status);
      }
      expect(codes.slice(0, 10).every((c) => c === 201)).toBe(true);
      expect(codes.slice(10)).toEqual([429, 429]);
    });
  });
});
