import { INestApplication, Logger } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { App } from 'supertest/types.js';
import type { Role } from '../../src/common/auth/roles.decorator.js';
import { CommonModule } from '../../src/common/common.module.js';
import { CorsIoAdapter } from '../../src/common/cors-io.adapter.js';
import { HealthController } from '../../src/health/health.controller.js';
import { HealthService } from '../../src/health/health.service.js';
import { MessagesModule } from '../../src/messages/messages.module.js';
import { Conversation } from '../../src/messages/schemas/conversation.schema.js';
import { Message } from '../../src/messages/schemas/message.schema.js';
import { Delivery } from '../../src/webhooks/schemas/delivery.schema.js';
import { Webhook } from '../../src/webhooks/schemas/webhook.schema.js';
import { createMemoryModel } from './memory-model.js';

// Only for the tests. The real secret comes from JWT_SECRET in .env.
export const TEST_JWT_SECRET = 'messaging-e2e-secret-not-used-anywhere-else';
export const TEST_FRONTEND_ORIGIN = 'http://localhost:3000';
const signer = new JwtService({ secret: TEST_JWT_SECRET });

// Signs a token the way auth-service does: { sub, role, name }.
export const bearer = (role: Role, sub = `${role}-1`, name = `Test ${role}`) =>
  `Bearer ${signer.sign({ sub, role, name })}`;

// A stand-in for the MongoDB connection that the health check pings.
export function fakeConnection(up = true) {
  return { readyState: up ? 1 : 0, db: { admin: () => ({ ping: async () => ({ ok: 1 }) }) } };
}

// Nothing listens on port 9 here, so a test that forgets to start the fake services fails clearly (503).
const NOWHERE = 'http://127.0.0.1:9';

// The same modules and building blocks as the running service. The database is replaced by in-memory
// models, and children-service and users-service by the address of a fake (see fake-team-services.ts).
// The webhook sender in the tests: short waits, so a whole retry story takes well under a second.
export const TEST_RETRY_DELAYS_MS = [100, 150, 200];

export async function createTestApp(options: { servicesUrl?: string; timeoutMs?: number; listen?: boolean } = {}) {
  const connection = fakeConnection();
  const conversations = createMemoryModel({
    lastMessageAt: null,
    lastMessageText: '',
    lastSenderName: '',
    unreadForParent: 0,
    unreadForStaff: 0,
  });
  const messages = createMemoryModel();
  const webhooks = createMemoryModel({ active: true, description: '' });
  const deliveries = createMemoryModel({ status: 'pending', attempts: 0, nextAttemptAt: null, deliveredAt: null, log: [] });
  const url = options.servicesUrl ?? NOWHERE;
  const timeout = String(options.timeoutMs ?? 2000);

  const moduleRef = await Test.createTestingModule({
    imports: [
      ConfigModule.forRoot({
        isGlobal: true,
        ignoreEnvFile: true,
        load: [
          () => ({
            CHILDREN_SERVICE_URL: url,
            USERS_SERVICE_URL: url,
            CHILDREN_SERVICE_TIMEOUT_MS: timeout,
            USERS_SERVICE_TIMEOUT_MS: timeout,
            WEBHOOK_RETRY_DELAYS_MS: TEST_RETRY_DELAYS_MS.join(','),
            WEBHOOK_TIMEOUT_MS: '500',
            WEBHOOK_POLL_MS: '25',
          }),
        ],
      }),
      JwtModule.register({ global: true, secret: TEST_JWT_SECRET }),
      CommonModule,
      MessagesModule,
    ],
    controllers: [HealthController],
    providers: [HealthService, { provide: getConnectionToken(), useValue: connection }],
  })
    .overrideProvider(getModelToken(Conversation.name))
    .useValue(conversations)
    .overrideProvider(getModelToken(Message.name))
    .useValue(messages)
    .overrideProvider(getModelToken(Webhook.name))
    .useValue(webhooks)
    .overrideProvider(getModelToken(Delivery.name))
    .useValue(deliveries)
    .compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>({ logger: false });
  Logger.overrideLogger(false);
  app.useWebSocketAdapter(new CorsIoAdapter(app, TEST_FRONTEND_ORIGIN));
  let appUrl = '';
  if (options.listen) {
    // A real port, so a real Socket.IO client can connect (the live chat tests).
    await app.listen(0, '127.0.0.1');
    const server = app.getHttpServer() as unknown as Server;
    appUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  } else {
    await app.init();
  }
  return { app, url: appUrl, connection, conversations, messages, webhooks, deliveries };
}
