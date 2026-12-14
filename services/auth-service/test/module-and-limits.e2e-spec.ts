import { HttpService } from '@nestjs/axios';
import { INestApplication, UnauthorizedException } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { AuthController } from '../src/auth/auth.controller';
import { AuthService } from '../src/auth/auth.service';
import { AlertsService } from '../src/requests/alerts.service';
import { RequestsService } from '../src/requests/requests.service';
import { UsersClient } from '../src/users-client/users-client.service';
import { UsersClientModule } from '../src/users-client/users-client.module';
import { setupApp } from './setup';

describe('dynamic module, lifecycle hook and login rate limit', () => {
  it('UsersClientModule.register() passes its options on (dynamic module)', async () => {
    const moduleRef = await Test.createTestingModule({ imports: [ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }), UsersClientModule.register({ timeoutMs: 1234 })] }).compile();
    expect(moduleRef.get(UsersClient)).toBeDefined();
    expect(moduleRef.get(HttpService).axiosRef.defaults.timeout).toBe(1234);
    await moduleRef.close();
  });

  it('AlertsService ends every open live stream when the module is destroyed (lifecycle hook)', () => {
    const alerts = new AlertsService();
    const seen: string[] = [];
    let completed = false;
    alerts.stream().subscribe({ next: (e) => seen.push(String(e.type)), complete: () => (completed = true) });
    alerts.emit({ type: 'request.created', request: { id: '1' } });
    expect(seen).toEqual(['request.created']);
    expect(completed).toBe(false);
    alerts.onModuleDestroy(); // Nest calls this when the app shuts down
    expect(completed).toBe(true);
  });

  describe('POST /auth/login rate limit', () => {
    let app: INestApplication;

    beforeAll(async () => {
      const moduleRef = await Test.createTestingModule({
        imports: [
          ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
          JwtModule.register({ global: true, secret: 'test-secret' }),
          ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
        ],
        controllers: [AuthController],
        providers: [
          AuthService,
          { provide: APP_GUARD, useClass: ThrottlerGuard },
          { provide: RequestsService, useValue: {} },
          { provide: UsersClient, useValue: { verify: async () => { throw new UnauthorizedException('Incorrect email or password'); } } },
        ],
      }).compile();
      app = moduleRef.createNestApplication();
      setupApp(app);
      await app.init();
    });

    afterAll(() => app.close());

    it('allows 10 tries a minute, then answers 429', async () => {
      const codes: number[] = [];
      for (let i = 0; i < 12; i++) {
        codes.push((await request(app.getHttpServer()).post('/auth/login').send({ email: 'a@b.com', password: 'wrong-password' })).status);
      }
      expect(codes.slice(0, 10).every((c) => c === 401)).toBe(true);
      expect(codes.slice(10)).toEqual([429, 429]);
    });
  });
});
