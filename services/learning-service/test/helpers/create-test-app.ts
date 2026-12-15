import { INestApplication, Logger } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types.js';
import type { Role } from '../../src/common/auth/roles.decorator.js';
import { CommonModule } from '../../src/common/common.module.js';
import { GradesModule } from '../../src/grades/grades.module.js';
import { Grade } from '../../src/grades/schemas/grade.schema.js';
import { HealthController } from '../../src/health/health.controller.js';
import { HealthService } from '../../src/health/health.service.js';
import { LessonsModule } from '../../src/lessons/lessons.module.js';
import { Lesson } from '../../src/lessons/schemas/lesson.schema.js';
import { createFakeModel } from './fake-model.js';

// Used only by the tests. The real secret comes from JWT_SECRET in .env.
const TEST_JWT_SECRET = 'e2e-test-secret-not-used-anywhere-else';
const signer = new JwtService({ secret: TEST_JWT_SECRET });

// Signs a token the way auth-service does: { sub, role, name }.
export const bearer = (role: Role, sub = `${role}-1`) =>
  `Bearer ${signer.sign({ sub, role, name: `Test ${role}` })}`;

// The same modules as the running app, with the database replaced by in-memory models.
// By default nothing listens at the children-service address.
export async function createTestApp(childrenServiceUrl = 'http://127.0.0.1:1') {
  const lessons = createFakeModel({ description: '' });
  const grades = createFakeModel({ note: '' });
  const connection = { readyState: 1, db: { admin: () => ({ ping: async () => ({ ok: 1 }) }) } };
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [() => ({ CHILDREN_SERVICE_URL: childrenServiceUrl, CHILDREN_SERVICE_TIMEOUT_MS: 300 })],
      }),
      JwtModule.register({ global: true, secret: TEST_JWT_SECRET }),
      CommonModule,
      LessonsModule,
      GradesModule,
    ],
    controllers: [HealthController],
    providers: [HealthService, { provide: getConnectionToken(), useValue: connection }],
  })
    .overrideProvider(getModelToken(Lesson.name))
    .useValue(lessons)
    .overrideProvider(getModelToken(Grade.name))
    .useValue(grades)
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({ logger: false });
  Logger.overrideLogger(false);
  await app.init();
  return { app, lessons, grades };
}
