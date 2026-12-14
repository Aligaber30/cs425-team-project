import { INestApplication, Logger } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { App } from 'supertest/types.js';
import { AppController } from '../../src/app.controller.js';
import { AppService } from '../../src/app.service.js';
import { ChildrenModule } from '../../src/children/children.module.js';
import { Child } from '../../src/children/schemas/child.schema.js';
import { CommonModule } from '../../src/common/common.module.js';
import { createFakeChildModel } from './fake-child-model.js';

// Builds the app the same way AppModule does (same CommonModule and ChildrenModule),
// except MongooseModule.forRootAsync is left out and the Child model is replaced by
// an in-memory fake. No .env, no MongoDB connection.
export async function createTestApp() {
  const fakeModel = createFakeChildModel();
  const moduleRef = await Test.createTestingModule({
    imports: [CommonModule, ChildrenModule],
    controllers: [AppController],
    providers: [AppService],
  })
    .overrideProvider(getModelToken(Child.name))
    .useValue(fakeModel)
    .compile();

  const app = moduleRef.createNestApplication<INestApplication<App>>({
    logger: false,
  });
  // Keep test output quiet; the interceptor's log lines are checked in unit tests.
  Logger.overrideLogger(false);
  await app.init();
  return { app, fakeModel };
}
