import { INestApplication, Logger } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import type { Role } from '../../src/common/auth/roles.decorator.js';
import { CommonModule } from '../../src/common/common.module.js';
import { HealthController } from '../../src/health/health.controller.js';
import { HealthService } from '../../src/health/health.service.js';

// Only for the tests. The real secret comes from JWT_SECRET in .env.
export const TEST_JWT_SECRET = 'messaging-e2e-secret-not-used-anywhere-else';
const signer = new JwtService({ secret: TEST_JWT_SECRET });

// Signs a token the way auth-service does: { sub, role, name }.
export const bearer = (role: Role, sub = `${role}-1`, name = `Test ${role}`) =>
  `Bearer ${signer.sign({ sub, role, name })}`;

// A stand-in for the MongoDB connection that the health check pings.
export function fakeConnection(up = true) {
  return { readyState: up ? 1 : 0, db: { admin: () => ({ ping: async () => ({ ok: 1 }) }) } };
}

// The same building blocks as the running service, with no real database.
export async function createTestApp() {
  const connection = fakeConnection();
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true }),
      JwtModule.register({ global: true, secret: TEST_JWT_SECRET }),
      CommonModule,
    ],
    controllers: [HealthController],
    providers: [HealthService, { provide: getConnectionToken(), useValue: connection }],
  }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({ logger: false });
  Logger.overrideLogger(false);
  await app.init();
  return { app, connection };
}
