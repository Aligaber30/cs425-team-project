import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import http from 'node:http';
import request from 'supertest';
import { ChildrenClient } from '../src/children-client/children-client.service';
import { InternalNotificationsController } from '../src/notifications/internal.controller';
import { LiveFeedService } from '../src/notifications/live-feed.service';
import { NotificationsController } from '../src/notifications/notifications.controller';
import { NotificationsService } from '../src/notifications/notifications.service';
import { AdminNotification } from '../src/notifications/schemas/notification.schema';
import { FakeNotificationModel } from './fake-notification-model';
import { setupApp } from './setup';

// A stand-in for Hala's children-service client.
class FakeChildrenClient {
  counts: Record<string, number> = {};
  down = false;
  async countForParent(parentId: string): Promise<number | null> {
    if (this.down) return null;
    return this.counts[parentId] ?? 0;
  }
}

const internal = { 'x-internal-key': 'internal-secret' };
const mona = {
  id: 'r1',
  name: 'Mona',
  email: 'mona@example.com',
  role: 'parent',
  status: 'pending',
};

describe('notifications-service (HTTP, fake children-service and in-memory database)', () => {
  let app: INestApplication;
  let jwt: JwtService;
  let admin1: string;
  let admin2: string;
  let teacher: string;
  let children: FakeChildrenClient;
  let firstId: string;
  const server = () => app.getHttpServer();
  const as = (t: string) => ({ Authorization: `Bearer ${t}` });

  beforeAll(async () => {
    children = new FakeChildrenClient();
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [
            () => ({
              JWT_SECRET: 'test-secret',
              INTERNAL_API_KEY: 'internal-secret',
            }),
          ],
        }),
        JwtModule.register({
          global: true,
          secret: 'test-secret',
          signOptions: { expiresIn: '1h' },
        }),
      ],
      controllers: [NotificationsController, InternalNotificationsController],
      providers: [
        NotificationsService,
        LiveFeedService,
        { provide: ChildrenClient, useValue: children },
        {
          provide: getModelToken(AdminNotification.name),
          useValue: new FakeNotificationModel(),
        },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
    jwt = app.get(JwtService);
    admin1 = jwt.sign({
      sub: '64b000000000000000000001',
      role: 'admin',
      name: 'Admin One',
    });
    admin2 = jwt.sign({
      sub: '64b000000000000000000002',
      role: 'admin',
      name: 'Admin Two',
    });
    teacher = jwt.sign({
      sub: '64b000000000000000000003',
      role: 'teacher',
      name: 'T',
    });
  });

  afterAll(() => app.close());

  it('the internal route is for other services only and validates its input', async () => {
    await request(server())
      .post('/internal/notifications')
      .send({})
      .expect(403);
    await request(server())
      .post('/internal/notifications')
      .set({ 'x-internal-key': 'wrong' })
      .send({})
      .expect(403);
    await request(server())
      .post('/internal/notifications')
      .set(internal)
      .send({ kind: 'nope', title: 'x', request: {} })
      .expect(400);
    await request(server())
      .post('/internal/notifications')
      .set(internal)
      .send({ kind: 'request.created', title: '', request: {} })
      .expect(400);
    await request(server())
      .post('/internal/notifications')
      .set(internal)
      .send({ kind: 'request.created', title: 'x' })
      .expect(400);
  });

  it('saves a notification reported by registration-service', async () => {
    const res = await request(server())
      .post('/internal/notifications')
      .set(internal)
      .send({
        kind: 'request.created',
        title: 'New parent sign-up: Mona',
        request: mona,
      })
      .expect(201);
    expect(res.body).toMatchObject({
      kind: 'request.created',
      title: 'New parent sign-up: Mona',
      read: false,
    });
    firstId = res.body.id;
  });

  it('only admins can read the notification centre', async () => {
    await request(server()).get('/notifications').expect(401);
    await request(server()).get('/notifications').set(as(teacher)).expect(403);
    await request(server())
      .get('/notifications/unread-count')
      .set(as(teacher))
      .expect(403);
    const list = await request(server())
      .get('/notifications')
      .set(as(admin1))
      .expect(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].request.email).toBe('mona@example.com');
  });

  it('every admin has their own read state and unread count', async () => {
    expect(
      (
        await request(server())
          .get('/notifications/unread-count')
          .set(as(admin1))
          .expect(200)
      ).body,
    ).toEqual({ unread: 1 });
    await request(server())
      .patch(`/notifications/${firstId}/read`)
      .set(as(admin1))
      .expect(200);
    expect(
      (
        await request(server())
          .get('/notifications/unread-count')
          .set(as(admin1))
      ).body,
    ).toEqual({ unread: 0 });
    expect(
      (
        await request(server())
          .get('/notifications/unread-count')
          .set(as(admin2))
      ).body,
    ).toEqual({ unread: 1 });
    const unreadForAdmin1 = await request(server())
      .get('/notifications?unread=true')
      .set(as(admin1))
      .expect(200);
    expect(unreadForAdmin1.body).toHaveLength(0);
    const asAdmin2 = await request(server())
      .get('/notifications?unread=true')
      .set(as(admin2))
      .expect(200);
    expect(asAdmin2.body).toHaveLength(1);
  });

  it('read: rejects a malformed id, a missing notification, and supports "mark all"', async () => {
    await request(server())
      .patch('/notifications/not-an-id/read')
      .set(as(admin1))
      .expect(400);
    await request(server())
      .patch('/notifications/64b0000000000000000000ff/read')
      .set(as(admin1))
      .expect(404);
    const all = await request(server())
      .post('/notifications/read-all')
      .set(as(admin2))
      .expect(200);
    expect(all.body).toEqual({ updated: 1 });
    expect(
      (
        await request(server())
          .get('/notifications/unread-count')
          .set(as(admin2))
      ).body,
    ).toEqual({ unread: 0 });
  });

  it('list: validates the query', async () => {
    await request(server())
      .get('/notifications?limit=0')
      .set(as(admin1))
      .expect(400);
    await request(server())
      .get('/notifications?limit=101')
      .set(as(admin1))
      .expect(400);
    await request(server())
      .get('/notifications?limit=abc')
      .set(as(admin1))
      .expect(400);
  });

  it('an approved parent shows how many children are linked (children-service), and "unknown" when it is down', async () => {
    await request(server())
      .post('/internal/notifications')
      .set(internal)
      .send({
        kind: 'request.updated',
        title: 'Approved: Mona',
        request: { ...mona, status: 'approved' },
        userId: 'u-mona',
      })
      .expect(201);
    await request(server())
      .post('/internal/notifications')
      .set(internal)
      .send({
        kind: 'request.updated',
        title: 'Approved: Layla (teacher)',
        request: { id: 'r2', role: 'teacher', status: 'approved' },
        userId: 'u-layla',
      })
      .expect(201);

    const none = await request(server())
      .get('/notifications')
      .set(as(admin1))
      .expect(200);
    const approvedParent = none.body.find(
      (n: any) => n.title === 'Approved: Mona',
    );
    const approvedTeacher = none.body.find((n: any) =>
      n.title.startsWith('Approved: Layla'),
    );
    const created = none.body.find((n: any) => n.kind === 'request.created');
    expect(approvedParent.childrenCount).toBe(0);
    expect(approvedTeacher.childrenCount).toBeUndefined(); // only parents have children
    expect(created.childrenCount).toBeUndefined();

    children.counts['u-mona'] = 2;
    const two = await request(server()).get('/notifications').set(as(admin1));
    expect(
      two.body.find((n: any) => n.title === 'Approved: Mona').childrenCount,
    ).toBe(2);

    children.down = true;
    const down = await request(server())
      .get('/notifications')
      .set(as(admin1))
      .expect(200); // still works
    expect(
      down.body.find((n: any) => n.title === 'Approved: Mona').childrenCount,
    ).toBeNull();
    children.down = false;
  });

  // ---- the live feed (SSE) ----
  const openStream = (path: string, headers: Record<string, string> = {}) =>
    new Promise<{
      res: http.IncomingMessage;
      chunks: string[];
      close: () => void;
    }>((resolve, reject) => {
      const address = server().address();
      const port = typeof address === 'object' && address ? address.port : 0;
      const req = http.get(
        { host: '127.0.0.1', port, path, headers },
        (res) => {
          const chunks: string[] = [];
          res.setEncoding('utf8');
          res.on('data', (c: string) => chunks.push(c));
          resolve({ res, chunks, close: () => req.destroy() });
        },
      );
      req.on('error', reject);
    });
  const until = async (test: () => boolean) => {
    for (let i = 0; i < 100 && !test(); i++)
      await new Promise((r) => setTimeout(r, 20));
  };

  it('stream: needs an admin token (accepted in the address because EventSource cannot send headers)', async () => {
    await request(server()).get('/notifications/stream').expect(401);
    await request(server())
      .get(`/notifications/stream?token=${teacher}`)
      .expect(403);
    await request(server())
      .get('/notifications/stream?token=garbage')
      .expect(401);
  });

  beforeAll(async () => {
    await app.listen(0);
  });

  it('stream: an open admin page receives a new notification without refreshing', async () => {
    const stream = await openStream(`/notifications/stream?token=${admin1}`);
    expect(stream.res.statusCode).toBe(200);
    expect(stream.res.headers['content-type']).toMatch(/text\/event-stream/);
    await request(server())
      .post('/internal/notifications')
      .set(internal)
      .send({
        kind: 'request.created',
        title: 'New teacher sign-up: Omar',
        request: { id: 'r3', name: 'Omar', role: 'teacher', status: 'pending' },
      })
      .expect(201);
    await until(() => stream.chunks.join('').includes('Omar'));
    const text = stream.chunks.join('');
    expect(text).toContain('event: request.created');
    expect(text).toContain('New teacher sign-up: Omar');
    stream.close();
  });

  it('stream: after a reconnect, the notifications saved in the meantime are replayed (Last-Event-ID)', async () => {
    const first = await request(server()).get('/notifications').set(as(admin1));
    const lastSeen = first.body[0].id; // newest one the page knew about
    const missedA = await request(server())
      .post('/internal/notifications')
      .set(internal)
      .send({
        kind: 'request.created',
        title: 'Missed while offline A',
        request: { id: 'r4', status: 'pending' },
      });
    const missedB = await request(server())
      .post('/internal/notifications')
      .set(internal)
      .send({
        kind: 'request.resubmitted',
        title: 'Missed while offline B',
        request: { id: 'r5', status: 'pending' },
      });
    const stream = await openStream(`/notifications/stream?token=${admin2}`, {
      'Last-Event-ID': lastSeen,
    });
    await until(() => stream.chunks.join('').includes('offline B'));
    const text = stream.chunks.join('');
    expect(text).toContain(`id: ${missedA.body.id}`);
    expect(text).toContain(`id: ${missedB.body.id}`);
    expect(text.indexOf('offline A')).toBeLessThan(text.indexOf('offline B'));
    expect(text).not.toContain('Approved: Mona');
    stream.close();
  });

  it('stream: a malformed Last-Event-ID is ignored instead of failing', async () => {
    const stream = await openStream(`/notifications/stream?token=${admin1}`, {
      'Last-Event-ID': 'garbage',
    });
    expect(stream.res.statusCode).toBe(200);
    stream.close();
  });
});
