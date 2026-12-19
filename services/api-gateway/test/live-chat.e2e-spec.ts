import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as connect } from 'socket.io-client';
import { Server } from 'socket.io';
import { GatewayModule } from '../src/gateway/gateway.module';
import { setupApp } from './setup';

// The live parent-teacher chat (Socket.IO on messaging-service, path /messages/socket.io) must reach
// messaging-service through the gateway, and must not be mixed up with attendance-service's /socket.io.
describe('api-gateway: live chat (Socket.IO) forwarded to messaging-service', () => {
  const upstreams: { server: http.Server; io: Server }[] = [];
  let app: INestApplication;
  let gatewayUrl: string;
  const seenAuth: unknown[] = [];

  // A stand-in service that greets every socket with its own name.
  async function startUpstream(path: string, event: string, name: string) {
    const server = http.createServer((_req, res) => res.end('{}'));
    const io = new Server(server, {
      path,
      cors: { origin: 'http://localhost:3000' },
    });
    io.on('connection', (socket) => {
      seenAuth.push(socket.handshake.auth);
      socket.emit(event, { from: name });
    });
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
    upstreams.push({ server, io });
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  }

  beforeAll(async () => {
    const messagingUrl = await startUpstream(
      '/messages/socket.io',
      'message:new',
      'messaging-service',
    );
    const attendanceUrl = await startUpstream(
      '/socket.io',
      'attendance:update',
      'attendance-service',
    );
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              MESSAGING_SERVICE_URL: messagingUrl,
              ATTENDANCE_SERVICE_URL: attendanceUrl,
              RATE_LIMIT_PER_MINUTE: 3,
            }),
          ],
        }),
        GatewayModule,
      ],
    }).compile();
    app = moduleRef.createNestApplication({ bodyParser: false });
    app.enableCors({ origin: ['http://localhost:3000'] });
    setupApp(app);
    await app.listen(0, '127.0.0.1');
    const server = app.getHttpServer() as http.Server;
    gatewayUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    for (const u of upstreams) await u.io.close();
    await app.close();
  });

  function receive(
    path: string,
    event: string,
    options: Parameters<typeof connect>[1],
  ) {
    return new Promise<{ event: unknown; transport: string }>(
      (resolve, reject) => {
        const socket = connect(gatewayUrl, {
          ...options,
          path,
          reconnection: false,
          extraHeaders: { Origin: 'http://localhost:3000' },
        });
        const timer = setTimeout(() => {
          socket.close();
          reject(new Error('no event arrived through the gateway'));
        }, 4000);
        socket.on(event, (data) => {
          clearTimeout(timer);
          const transport = socket.io.engine.transport.name;
          socket.close();
          resolve({ event: data, transport });
        });
        socket.on('connect_error', (e) => {
          clearTimeout(timer);
          reject(e);
        });
      },
    );
  }

  it('a WebSocket connection on /messages/socket.io reaches messaging-service, with the login token', async () => {
    const res = await receive('/messages/socket.io', 'message:new', {
      transports: ['websocket'],
      auth: { token: 'chat-token' },
    });
    expect(res).toEqual({
      event: { from: 'messaging-service' },
      transport: 'websocket',
    });
    expect(seenAuth).toContainEqual({ token: 'chat-token' });
  });

  it('the plain-HTTP fallback (long polling) works too, and is not rate limited', async () => {
    for (let i = 0; i < 4; i++) {
      const res = await receive('/messages/socket.io', 'message:new', {
        transports: ['polling'],
      });
      expect(res.transport).toBe('polling');
    }
  });

  it("attendance-service's /socket.io still goes to attendance-service", async () => {
    const res = await receive('/socket.io', 'attendance:update', {
      transports: ['websocket'],
    });
    expect(res.event).toEqual({ from: 'attendance-service' });
  });
});
