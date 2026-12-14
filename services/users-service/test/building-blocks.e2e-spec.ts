import { Controller, Get, INestApplication, Logger } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { getConnectionToken } from '@nestjs/mongoose';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { lastValueFrom, of } from 'rxjs';
import { LoggingInterceptor } from '../src/common/logging.interceptor';
import { CurrentUser } from '../src/common/current-user.decorator';
import { JwtAuthGuard, type AuthUser } from '../src/common/jwt-auth.guard';
import { HealthController } from '../src/health/health.controller';
import { HealthService } from '../src/health/health.service';
import { setupApp } from './setup';
import { UseGuards } from '@nestjs/common';

// A tiny controller only for the test: shows what the @CurrentUser() decorator gives a handler.
@Controller('whoami')
@UseGuards(JwtAuthGuard)
class WhoAmIController {
  @Get()
  all(@CurrentUser() user: AuthUser) {
    return user;
  }
  @Get('limited')
  limited() {
    return {};
  }
  @Get('name')
  name(@CurrentUser('name') name: string) {
    return { name };
  }
}

describe('building blocks (custom decorator, health check, rate limiting)', () => {
  let app: INestApplication;
  let jwt: JwtService;
  const server = () => app.getHttpServer();
  let connectionState = 1;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
        JwtModule.register({ global: true, secret: 'test-secret' }),
        ThrottlerModule.forRoot([{ ttl: 60_000, limit: 4 }]),
      ],
      controllers: [WhoAmIController, HealthController],
      providers: [
        HealthService,
        JwtAuthGuard,
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: getConnectionToken(), useValue: { get readyState() { return connectionState; } } },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    jwt = app.get(JwtService);
  });

  afterAll(() => app.close());

  it('@CurrentUser() hands the token content (or one field) to the handler', async () => {
    const token = jwt.sign({ sub: '64b000000000000000000009', role: 'teacher', name: 'Mona' });
    const auth = { Authorization: `Bearer ${token}` };
    const all = await request(server()).get('/whoami').set(auth).expect(200);
    expect(all.body).toMatchObject({ sub: '64b000000000000000000009', role: 'teacher', name: 'Mona' });
    const one = await request(server()).get('/whoami/name').set(auth).expect(200);
    expect(one.body).toEqual({ name: 'Mona' });
  });

  it('GET /health reports the database state and is not rate limited', async () => {
    for (let i = 0; i < 8; i++) await request(server()).get('/health').expect(200);
    const ok = await request(server()).get('/health').expect(200);
    expect(ok.body).toMatchObject({ status: 'ok', database: 'connected' });
    connectionState = 0;
    const down = await request(server()).get('/health').expect(200);
    expect(down.body).toMatchObject({ status: 'degraded', database: 'disconnected' });
  });

  it('rate limiting: too many requests from one address get 429', async () => {
    const codes: number[] = [];
    for (let i = 0; i < 6; i++) codes.push((await request(server()).get('/whoami/limited')).status);
    expect(codes.slice(0, 4)).toEqual([401, 401, 401, 401]); // the 4 allowed ones reach the login check
    expect(codes.slice(4)).toEqual([429, 429]); // the rest are stopped
  });
});

describe('LoggingInterceptor', () => {
  it('logs a stream only once and hides the token in the address', async () => {
    const lines: string[] = [];
    const spy = jest.spyOn(Logger.prototype, 'log').mockImplementation((m: unknown) => void lines.push(String(m)));
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET', originalUrl: '/auth/requests/stream?token=secret.jwt.value&x=1' }),
        getResponse: () => ({ statusCode: 200 }),
      }),
    } as never;
    await lastValueFrom(new LoggingInterceptor().intercept(ctx, { handle: () => of('ping', 'ping', 'ping') }));
    spy.mockRestore();
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/^GET \/auth\/requests\/stream\?token=\[hidden\]&x=1 200 \+\d+ms$/);
    expect(lines[0]).not.toContain('secret.jwt.value');
  });
});
