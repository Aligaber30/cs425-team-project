import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { CHAT_PATH, CONVERSATION_READ, MESSAGE_NEW, type NewMessageEvent, type ReadEvent } from '../src/messages/chat.gateway.js';
import { NO_CLASS_YET } from '../src/messages/conversation-access.js';
import { bearer, createTestApp, TEST_FRONTEND_ORIGIN, TEST_JWT_SECRET } from './helpers/create-test-app.js';
import { startFakeTeamServices, type FakeChild } from './helpers/fake-team-services.js';

const PARENT = 'a00000000000000000000001';
const OTHER_PARENT = 'a00000000000000000000002';
const TEACHER = 'b00000000000000000000001';
const OTHER_TEACHER = 'b00000000000000000000002';
const NEW_TEACHER = 'b00000000000000000000003';
const LINA: FakeChild = { _id: 'c00000000000000000000001', name: 'Lina', classroom: 'Butterflies', parentId: PARENT };

const token = (header: string) => header.replace(/^Bearer /, '');
const parent = bearer('parent', PARENT, 'Salma');
const otherParent = bearer('parent', OTHER_PARENT, 'Mona');
const teacher = bearer('teacher', TEACHER, 'Ms Soha');
const otherTeacher = bearer('teacher', OTHER_TEACHER, 'Mr Ali');
const admin = bearer('admin', 'd00000000000000000000001', 'Admin');

// The live chat over a real Socket.IO connection, connected the way the website does.
describe('live chat (Socket.IO)', () => {
  let services: Awaited<ReturnType<typeof startFakeTeamServices>>;
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  const sockets: Socket[] = [];

  const open = (header?: string) => {
    const socket = io(ctx.url, {
      path: CHAT_PATH,
      auth: header ? { token: token(header) } : {},
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: { Origin: TEST_FRONTEND_ORIGIN },
    });
    sockets.push(socket);
    return socket;
  };

  // Connected AND placed in its room: the server says nothing more, so wait a moment after "connect".
  const connect = async (header: string) => {
    const socket = open(header);
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    await settle();
    expect(socket.connected).toBe(true);
    return socket;
  };

  const collect = <T>(socket: Socket, event: string) => {
    const got: T[] = [];
    socket.on(event, (e: T) => got.push(e));
    return got;
  };

  const settle = () => new Promise((r) => setTimeout(r, 200));
  const send = (who: string, text: string) =>
    request(ctx.app.getHttpServer()).post(`/messages/child/${LINA._id}`).set('Authorization', who).send({ text });

  beforeEach(async () => {
    services = await startFakeTeamServices(TEST_JWT_SECRET, [LINA], { [TEACHER]: 'Butterflies', [OTHER_TEACHER]: 'Bees' });
    ctx = await createTestApp({ servicesUrl: services.url, listen: true });
  });
  afterEach(async () => {
    sockets.splice(0).forEach((s) => s.disconnect());
    await ctx.app.close();
    await services.close();
  });

  it("a message reaches the child's parent, the class's teacher and the admins at once, and nobody else", async () => {
    const toParent = collect<NewMessageEvent>(await connect(parent), MESSAGE_NEW);
    const toTeacher = collect<NewMessageEvent>(await connect(teacher), MESSAGE_NEW);
    const toAdmin = collect<NewMessageEvent>(await connect(admin), MESSAGE_NEW);
    const toOtherParent = collect<NewMessageEvent>(await connect(otherParent), MESSAGE_NEW);
    const toOtherTeacher = collect<NewMessageEvent>(await connect(otherTeacher), MESSAGE_NEW);

    await send(parent, 'Did Lina eat well?').expect(201);
    await send(teacher, 'Yes, all of it!').expect(201);
    await settle();

    for (const got of [toParent, toTeacher, toAdmin]) {
      expect(got.map((e) => e.message.text)).toEqual(['Did Lina eat well?', 'Yes, all of it!']);
      expect(got[0]).toMatchObject({ childId: LINA._id, childName: 'Lina', classroom: 'Butterflies' });
      expect(got[0].message).toMatchObject({ senderRole: 'parent', senderName: 'Salma' });
    }
    expect(toOtherParent).toEqual([]);
    expect(toOtherTeacher).toEqual([]);
  });

  it('marking as read is announced, so the other side can show "seen"', async () => {
    const reads = collect<ReadEvent>(await connect(parent), CONVERSATION_READ);
    await send(parent, 'Hello').expect(201);
    await request(ctx.app.getHttpServer())
      .patch(`/messages/child/${LINA._id}/read`)
      .set('Authorization', teacher)
      .expect(200);
    await settle();
    expect(reads).toEqual([{ childId: LINA._id, by: 'teacher' }]);
  });

  it('nothing is announced when the message is refused', async () => {
    const toTeacher = collect<NewMessageEvent>(await connect(teacher), MESSAGE_NEW);
    await send(otherParent, 'Not my child').expect(403);
    await send(parent, '   ').expect(400);
    await settle();
    expect(toTeacher).toEqual([]);
  });

  it.each([
    ['no token', undefined, 'Please log in first'],
    ['a forged token', 'Bearer not.a.jwt', 'Please log in first'],
    ['a teacher with no class', bearer('teacher', NEW_TEACHER), NO_CLASS_YET],
  ])('a connection with %s is told why and closed', async (_label, header, reason) => {
    const socket = open(header);
    const told = new Promise<{ message: string }>((resolve) => socket.once('chat:error', resolve));
    const closed = new Promise<void>((resolve) => socket.once('disconnect', () => resolve()));
    expect(await told).toEqual({ message: reason });
    await closed;
    expect(socket.connected).toBe(false);
  });
});
