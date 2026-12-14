import { INestApplication } from '@nestjs/common';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { bearer, createTestApp, TEST_FRONTEND_ORIGIN, tokenFor } from './helpers/create-test-app.js';
import { MARIAM, startFakeChildrenService } from './helpers/fake-children-service.js';

// Task 5: the live attendance feed over a real socket.io connection.
describe('live attendance feed (e2e)', () => {
  let children: Awaited<ReturnType<typeof startFakeChildrenService>>;
  let app: INestApplication<App>;
  let url: string;
  const sockets: Socket[] = [];

  // Connects like the frontend will: io(url, { auth: { token } }).
  function connect(token?: string): Promise<Socket> {
    const socket = io(url, {
      auth: token ? { token } : {},
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: { Origin: TEST_FRONTEND_ORIGIN },
    });
    sockets.push(socket);
    return new Promise((resolve, reject) => {
      socket.once('connect', () => resolve(socket));
      socket.once('connect_error', reject);
    });
  }

  // Collects every "attendance:update" a socket receives.
  const listen = (socket: Socket) => {
    const got: { action: string; child: { name: string } }[] = [];
    socket.on('attendance:update', (msg) => got.push(msg));
    return got;
  };

  const scan = () =>
    request(app.getHttpServer())
      .post('/attendance/scan')
      .set('Authorization', bearer('teacher'))
      .send({ code: 'WWS-0001' })
      .expect(200);

  const settle = () => new Promise((r) => setTimeout(r, 150));

  beforeAll(async () => {
    children = await startFakeChildrenService();
  });
  afterAll(async () => {
    await children.close();
  });
  beforeEach(async () => {
    ({ app, url } = await createTestApp(children.url));
  });
  afterEach(async () => {
    sockets.splice(0).forEach((s) => s.disconnect());
    await app.close();
  });

  it("teachers and the child's own parent see check-in and check-out live; other parents do not", async () => {
    const teacher = listen(await connect(tokenFor('teacher')));
    const admin = listen(await connect(tokenFor('admin')));
    const ownParent = listen(await connect(tokenFor('parent', MARIAM.parentId)));
    const otherParent = listen(await connect(tokenFor('parent', 'p2')));

    await scan(); // check-in
    await scan(); // check-out
    await scan(); // already complete: not announced
    await settle();

    for (const got of [teacher, admin, ownParent]) {
      expect(got.map((m) => m.action)).toEqual(['check-in', 'check-out']);
      expect(got[0].child.name).toBe('Mariam');
    }
    expect(otherParent).toEqual([]);
  });

  it('a connection without a valid token is closed', async () => {
    for (const token of [undefined, 'not-a-jwt']) {
      // Listen for the close before connecting: the server may close the connection
      // straight after it opens, before a listener added later would be in place.
      const socket = io(url, {
        auth: token ? { token } : {},
        transports: ['websocket'],
        reconnection: false,
        extraHeaders: { Origin: TEST_FRONTEND_ORIGIN },
      });
      sockets.push(socket);
      const closed = new Promise<string>((resolve) => socket.once('disconnect', resolve));
      expect(await closed).toBe('io server disconnect');
    }
  });
});
