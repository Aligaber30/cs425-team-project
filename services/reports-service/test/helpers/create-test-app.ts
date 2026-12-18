import { INestApplication, Logger } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types.js';
import type { Role } from '../../src/common/auth/roles.decorator.js';
import { MessageActivity } from '../../src/activity/message-activity.schema.js';
import { AnnouncementsModule } from '../../src/announcements/announcements.module.js';
import { Announcement } from '../../src/announcements/schemas/announcement.schema.js';
import { CommonModule } from '../../src/common/common.module.js';
import { HealthController } from '../../src/health/health.controller.js';
import { HealthService } from '../../src/health/health.service.js';
import { ReportsModule } from '../../src/reports/reports.module.js';
import { Report } from '../../src/reports/schemas/report.schema.js';
import { setupSwagger } from '../../src/swagger.js';
import { createMemoryModel } from './memory-model.js';

// Only for the tests. The real secret comes from JWT_SECRET in .env.
export const TEST_JWT_SECRET = 'reports-e2e-secret-not-used-anywhere-else';
const signer = new JwtService({ secret: TEST_JWT_SECRET });

// Signs a token the way auth-service does: { sub, role, name }.
export const bearer = (role: Role, sub = `${role}-1`, name = `Test ${role}`) =>
  `Bearer ${signer.sign({ sub, role, name })}`;

// A stand-in for the MongoDB connection that the health check pings.
export function fakeConnection(up = true) {
  return { readyState: up ? 1 : 0, db: { admin: () => ({ ping: async () => ({ ok: 1 }) }) } };
}

// The shared secret of messaging-service's webhook in the tests.
export const TEST_WEBHOOK_SECRET = 'reports-webhook-test-secret-0123';

// Nothing listens on port 9 here, so a test that forgets to start the fake services fails clearly (503).
const NOWHERE = 'http://127.0.0.1:9';

// The same modules and building blocks as the running service. The database is replaced by in-memory
// models, and children-service and users-service by the address of a fake (see fake-team-services.ts).
// webhookSecret: null starts the service without MESSAGING_WEBHOOK_SECRET, to test that case.
// careUrl: where Ali's meals-service and naps-service are (default: the same fake as the others).
export async function createTestApp(
  options: { servicesUrl?: string; careUrl?: string; swagger?: boolean; webhookSecret?: string | null } = {},
) {
  const connection = fakeConnection();
  const reports = createMemoryModel({ needs: '' });
  const announcements = createMemoryModel({ pinned: false });
  const activity = createMemoryModel(
    { fromFamily: 0, fromStaff: 0, lastMessageAt: null, eventIds: [] },
    { unique: [['childId', 'day']] },
  );
  const webhookSecret = options.webhookSecret === undefined ? TEST_WEBHOOK_SECRET : options.webhookSecret;
  const url = options.servicesUrl ?? NOWHERE;

  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [
          () => ({
            CHILDREN_SERVICE_URL: url,
            USERS_SERVICE_URL: url,
            CHILDREN_SERVICE_TIMEOUT_MS: '2000',
            USERS_SERVICE_TIMEOUT_MS: '2000',
            MEALS_SERVICE_URL: options.careUrl ?? url,
            NAPS_SERVICE_URL: options.careUrl ?? url,
            MEALS_SERVICE_TIMEOUT_MS: '2000',
            NAPS_SERVICE_TIMEOUT_MS: '2000',
            ...(webhookSecret ? { MESSAGING_WEBHOOK_SECRET: webhookSecret } : {}),
          }),
        ],
      }),
      JwtModule.register({ global: true, secret: TEST_JWT_SECRET }),
      CommonModule,
      ReportsModule,
      AnnouncementsModule,
    ],
    controllers: [HealthController],
    providers: [HealthService, { provide: getConnectionToken(), useValue: connection }],
  })
    .overrideProvider(getModelToken(Report.name))
    .useValue(reports)
    .overrideProvider(getModelToken(Announcement.name))
    .useValue(announcements)
    .overrideProvider(getModelToken(MessageActivity.name))
    .useValue(activity)
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({ logger: false, rawBody: true });
  Logger.overrideLogger(false);
  // Before init, so /docs is mapped ahead of the "not found" answer, as in main.ts.
  if (options.swagger) setupSwagger(app);
  await app.init();
  return { app, connection, reports, announcements, activity };
}
