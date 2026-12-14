import { INestApplication, Logger } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { App } from 'supertest/types.js';
import { AppController } from '../../src/app.controller.js';
import { AppService } from '../../src/app.service.js';
import { AttendanceModule } from '../../src/attendance/attendance.module.js';
import { Attendance } from '../../src/attendance/schemas/attendance.schema.js';
import type { AuthUser } from '../../src/common/auth/jwt-auth.guard.js';
import { CommonModule } from '../../src/common/common.module.js';
import { configureApp } from '../../src/configure-app.js';
import { HealthController } from '../../src/health/health.controller.js';
import { HealthService } from '../../src/health/health.service.js';
import { createFakeAttendanceModel } from './fake-attendance-model.js';

// A secret used only by the tests. The real one comes from JWT_SECRET in .env.
export const TEST_JWT_SECRET = 'attendance-e2e-secret-not-used-anywhere-else';
export const TEST_FRONTEND_ORIGIN = 'http://localhost:3000';

// Signs a token the same way auth-service does: { sub, role, name } with the shared secret.
const signer = new JwtService({ secret: TEST_JWT_SECRET });
export const tokenFor = (role: AuthUser['role'], sub = `${role}-1`) =>
  signer.sign({ sub, role, name: `Test ${role}` });
export const bearer = (role: AuthUser['role'], sub?: string) => `Bearer ${tokenFor(role, sub)}`;

// A stand-in for the Mongoose connection that /health pings.
export function createFakeConnection() {
  return {
    readyState: 1,
    pingFails: false,
    get db() {
      return {
        admin: () => ({
          ping: () => (this.pingFails ? Promise.reject(new Error('down')) : Promise.resolve({ ok: 1 })),
        }),
      };
    },
  };
}

// Builds the app the same way AppModule and main.ts do (same modules, guards,
// filter, interceptor, middleware, validation, CORS and live feed), except there is
// no .env and no MongoDB: the Attendance model and the connection are in-memory
// fakes, and CHILDREN_SERVICE_URL points at a fake children-service.
// The app really listens on a free port, so the live feed can be tested too.
export async function createTestApp(childrenServiceUrl: string) {
  const fakeModel = createFakeAttendanceModel();
  const fakeConnection = createFakeConnection();
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [() => ({ CHILDREN_SERVICE_URL: childrenServiceUrl })],
      }),
      JwtModule.register({ global: true, secret: TEST_JWT_SECRET }),
      CommonModule,
      AttendanceModule,
    ],
    controllers: [AppController, HealthController],
    providers: [AppService, HealthService, { provide: getConnectionToken(), useValue: fakeConnection }],
  })
    .overrideProvider(getModelToken(Attendance.name))
    .useValue(fakeModel)
    .compile();

  const app = moduleRef.createNestApplication<INestApplication<App>>({ logger: false });
  configureApp(app, TEST_FRONTEND_ORIGIN);
  // Keep test output quiet; the log lines are checked in unit tests.
  Logger.overrideLogger(false);
  await app.listen(0, '127.0.0.1');
  const { port } = (app.getHttpServer() as unknown as Server).address() as AddressInfo;
  return { app, fakeModel, fakeConnection, url: `http://127.0.0.1:${port}` };
}
