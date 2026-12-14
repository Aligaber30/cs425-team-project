import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import * as http from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as connect } from 'socket.io-client';
import { Server } from 'socket.io';
import { WebSocket } from 'ws';
import { GatewayModule } from '../src/gateway/gateway.module';
import { setupApp } from './setup';

// The live attendance feed (Socket.IO on attendance-service) must work through the gateway:
// WebSocket, and the plain-HTTP fallback (long polling) too.
describe('api-gateway: live feed (Socket.IO) forwarded to attendance-service', () => {
  let upstream: http.Server;
  let io: Server;
  let app: INestApplication;
  let gatewayUrl: string;
  const seenTransports: string[] = [];
  const seenAuth: unknown[] = [];

  beforeAll(async () => {
    upstream = http.createServer((req, res) => {
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ status: 'ok' }));
    });
    io = new Server(upstream, { cors: { origin: 'http://localhost:3000' } });
    io.engine.on('connection', (raw) => seenTransports.push(raw.transport.name));
    io.on('connection', (socket) => {
      seenAuth.push(socket.handshake.auth);
      socket.emit('attendance:update', { child: 'Mariam', type: 'check-in' });
    });
    await new Promise<void>((ok) => upstream.listen(0, '127.0.0.1', ok));
    const upstreamUrl = `http://127.0.0.1:${(upstream.address() as AddressInfo).port}`;

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ ATTENDANCE_SERVICE_URL: upstreamUrl, RATE_LIMIT_PER_MINUTE: 3 })],
        }),
        GatewayModule,
      ],
    }).compile();
    app = moduleRef.createNestApplication({ bodyParser: false });
    app.enableCors({ origin: ['http://localhost:3000'] });
    setupApp(app);
    await app.listen(0, '127.0.0.1');
    gatewayUrl = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await io.close();
    await app.close();
  });
  beforeEach(() => {
    seenTransports.length = 0;
    seenAuth.length = 0;
  });

  function receive(options: Parameters<typeof connect>[1]) {
    return new Promise<{ event: unknown; transport: string }>((resolve, reject) => {
      const socket = connect(gatewayUrl, { ...options, reconnection: false, extraHeaders: { Origin: 'http://localhost:3000' } });
      const timer = setTimeout(() => {
        socket.close();
        reject(new Error('no event arrived through the gateway'));
      }, 4000);
      socket.on('attendance:update', (event) => {
        clearTimeout(timer);
        const transport = socket.io.engine.transport.name;
        socket.close();
        resolve({ event, transport });
      });
      socket.on('connect_error', (e) => {
        clearTimeout(timer);
        reject(e);
      });
    });
  }

  it('a WebSocket connection through the gateway receives the live event', async () => {
    const res = await receive({ transports: ['websocket'], auth: { token: 'abc' } });
    expect(res.event).toEqual({ child: 'Mariam', type: 'check-in' });
    expect(res.transport).toBe('websocket');
    expect(seenTransports).toContain('websocket');
  });

  it('passes the login token sent in the handshake on to attendance-service', async () => {
    await receive({ transports: ['websocket'], auth: { token: 'my-login-token' } });
    expect(seenAuth).toContainEqual({ token: 'my-login-token' });
  });

  it('the plain-HTTP fallback (long polling) works too', async () => {
    const res = await receive({ transports: ['polling'] });
    expect(res.event).toEqual({ child: 'Mariam', type: 'check-in' });
    expect(res.transport).toBe('polling');
  });

  it('live-feed traffic is not rate limited (the limit here is only 3 requests a minute)', async () => {
    for (let i = 0; i < 3; i++) await receive({ transports: ['polling'] });
    const res = await fetch(`${gatewayUrl}/socket.io/?EIO=4&transport=polling`);
    expect(res.status).toBe(200);
  });

  it('refuses a WebSocket upgrade to any address that is not a live feed', async () => {
    const failed = await new Promise<boolean>((resolve) => {
      const ws = new WebSocket(gatewayUrl.replace('http', 'ws') + '/children/anything');
      ws.on('open', () => {
        ws.close();
        resolve(false);
      });
      ws.on('error', () => resolve(true));
      ws.on('close', () => resolve(true));
    });
    expect(failed).toBe(true);
  });
});
