import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types.js';
import { AttendanceModule } from '../../src/attendance/attendance.module.js';
import { Attendance } from '../../src/attendance/schemas/attendance.schema.js';
import { configureApp } from '../../src/configure-app.js';
import { createFakeAttendanceModel } from './fake-attendance-model.js';

// Builds the app the same way main.ts does (same module, same validation and CORS),
// except there is no .env and no MongoDB: the Attendance model is an in-memory fake
// and CHILDREN_SERVICE_URL points at the given (fake) children-service.
export async function createTestApp(childrenServiceUrl: string) {
  const fakeModel = createFakeAttendanceModel();
  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [() => ({ CHILDREN_SERVICE_URL: childrenServiceUrl })],
      }),
      AttendanceModule,
    ],
  })
    .overrideProvider(getModelToken(Attendance.name))
    .useValue(fakeModel)
    .compile();

  const app = moduleRef.createNestApplication<INestApplication<App>>({ logger: false });
  configureApp(app);
  await app.init();
  return { app, fakeModel };
}
