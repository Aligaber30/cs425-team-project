import { INestApplication, Logger } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types.js';
import { AppController } from '../../src/app.controller.js';
import { AppService } from '../../src/app.service.js';
import { ChildrenModule } from '../../src/children/children.module.js';
import { Child } from '../../src/children/schemas/child.schema.js';
import type { AuthUser } from '../../src/common/auth/jwt-auth.guard.js';
import { CommonModule } from '../../src/common/common.module.js';
import { buildCorsOptions } from '../../src/common/cors.js';
import { HealthController } from '../../src/health/health.controller.js';
import { HealthService } from '../../src/health/health.service.js';
import { createFakeChildModel } from './fake-child-model.js';

// A secret used only by the tests. The real one comes from JWT_SECRET in .env.
export const TEST_JWT_SECRET = 'e2e-test-secret-not-used-anywhere-else';
export const TEST_FRONTEND_ORIGIN = 'http://localhost:3000';

// Signs a token the same way auth-service does: { sub, role, name } with the shared secret.
const signer = new JwtService({ secret: TEST_JWT_SECRET });
export function tokenFor(role: AuthUser['role'], sub = `${role}-1`): string {
  return signer.sign({ sub, role, name: `Test ${role}` });
}
export const bearer = (role: AuthUser['role'], sub?: string) =>
  `Bearer ${tokenFor(role, sub)}`;

// A stand-in for the Mongoose connection that /health pings.
export function createFakeConnection() {
  return {
    readyState: 1,
    pingFails: false,
    get db() {
      return {
        admin: () => ({
          ping: () =>
            this.pingFails
              ? Promise.reject(new Error('down'))
              : Promise.resolve({ ok: 1 }),
        }),
      };
    },
  };
}

// Builds the app the same way AppModule and main.ts do (same CommonModule,
// ChildrenModule, guards, JWT checking and CORS settings), except there is no .env
// and no MongoDB: the Child model and the connection are in-memory fakes.
// options.usersServiceUrl switches on the parent check against a fake users-service;
// without it the check is off, as when USERS_SERVICE_URL is not set.
export async function createTestApp(options: { usersServiceUrl?: string } = {}) {
  const fakeModel = createFakeChildModel();
  const fakeConnection = createFakeConnection();
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [() => ({ USERS_SERVICE_URL: options.usersServiceUrl })],
      }),
      JwtModule.register({ global: true, secret: TEST_JWT_SECRET }),
      CommonModule,
      ChildrenModule,
    ],
    controllers: [AppController, HealthController],
    providers: [
      AppService,
      HealthService,
      { provide: getConnectionToken(), useValue: fakeConnection },
    ],
  })
    .overrideProvider(getModelToken(Child.name))
    .useValue(fakeModel)
    .compile();

  const app = moduleRef.createNestApplication<INestApplication<App>>({
    logger: false,
  });
  app.enableCors(buildCorsOptions(TEST_FRONTEND_ORIGIN));
  // Keep test output quiet; the interceptor's log lines are checked in unit tests.
  Logger.overrideLogger(false);
  await app.init();
  return { app, fakeModel, fakeConnection };
}
