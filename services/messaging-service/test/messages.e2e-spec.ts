import request from 'supertest';
import { NO_CLASS_YET, NOT_YOUR_CLASS } from '../src/messages/conversation-access.js';
import { bearer, createTestApp, TEST_JWT_SECRET } from './helpers/create-test-app.js';
import { startFakeTeamServices, type FakeChild } from './helpers/fake-team-services.js';

// Ids look like MongoDB ids, because ParseObjectIdPipe refuses anything else.
const PARENT = 'a00000000000000000000001';
const OTHER_PARENT = 'a00000000000000000000002';
const TEACHER = 'b00000000000000000000001';
const OTHER_TEACHER = 'b00000000000000000000002';
const NEW_TEACHER = 'b00000000000000000000003';
const LINA: FakeChild = { _id: 'c00000000000000000000001', name: 'Lina', classroom: 'Butterflies', parentId: PARENT };
const ADAM: FakeChild = { _id: 'c00000000000000000000002', name: 'Adam', classroom: 'Butterflies', parentId: OTHER_PARENT };
const OMAR: FakeChild = { _id: 'c00000000000000000000003', name: 'Omar', classroom: 'Bees', parentId: PARENT };
const NOBODY = 'c0000000000000000000000f';

const parent = bearer('parent', PARENT, 'Salma');
const otherParent = bearer('parent', OTHER_PARENT, 'Mona');
const teacher = bearer('teacher', TEACHER, 'Ms Soha');
const otherTeacher = bearer('teacher', OTHER_TEACHER, 'Mr Ali');
const newTeacher = bearer('teacher', NEW_TEACHER, 'Ms New');
const admin = bearer('admin', 'd00000000000000000000001', 'Admin');

describe('messages', () => {
  let services: Awaited<ReturnType<typeof startFakeTeamServices>>;
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  const http = () => request(ctx.app.getHttpServer());
  const send = (who: string, childId: string, text: string) =>
    http().post(`/messages/child/${childId}`).set('Authorization', who).send({ text });

  beforeEach(async () => {
    services = await startFakeTeamServices(TEST_JWT_SECRET, [LINA, ADAM, OMAR], {
      [TEACHER]: 'Butterflies',
      [OTHER_TEACHER]: 'Bees',
    });
    ctx = await createTestApp({ servicesUrl: services.url });
  });
  afterEach(async () => {
    await ctx.app.close();
    await services.close();
  });

  describe('guards and pipes', () => {
    it('401 without a login token', async () => {
      const res = await http().get('/messages/threads').expect(401);
      expect(res.body).toEqual({ statusCode: 401, message: 'Please log in first' });
    });

    it('401 with a token signed by someone else', async () => {
      await http().get('/messages/threads').set('Authorization', 'Bearer not.a.token').expect(401);
    });

    it('403 when an admin tries to write in a family chat', async () => {
      const res = await send(admin, LINA._id, 'Hello').expect(403);
      expect(res.body.message).toBe('You do not have access to this');
      expect(ctx.messages.docs).toHaveLength(0);
    });

    it('400 for an id that is not a MongoDB id, before anything else is asked', async () => {
      const res = await http().get('/messages/child/123').set('Authorization', parent).expect(400);
      expect(res.body.message).toBe('Invalid id: 123');
      expect(services.requests).toHaveLength(0);
    });

    it('400 for an empty message, and nothing is saved', async () => {
      const res = await send(parent, LINA._id, '    ').expect(400);
      expect(res.body.message).toBe('Please write a message');
      expect(ctx.messages.docs).toHaveLength(0);
    });

    it('drops fields that are not in the DTO (the sender always comes from the token)', async () => {
      await http()
        .post(`/messages/child/${LINA._id}`)
        .set('Authorization', parent)
        .send({ text: 'Hi', senderName: 'Someone else', senderRole: 'teacher' })
        .expect(201);
      expect(ctx.messages.docs[0]).toMatchObject({ senderName: 'Salma', senderRole: 'parent', senderId: PARENT });
    });
  });

  describe('a parent', () => {
    it('sees every own child in the list, even before the first message', async () => {
      const res = await http().get('/messages/threads').set('Authorization', parent).expect(200);
      expect(res.body.map((t: { childName: string }) => t.childName)).toEqual(['Lina', 'Omar']);
      expect(res.body[0]).toMatchObject({ childId: LINA._id, classroom: 'Butterflies', lastMessageAt: null, unread: 0 });
    });

    it('sends a message: it is trimmed, saved with the sender from the token, and starts the conversation', async () => {
      const res = await send(parent, LINA._id, '  Did Lina eat well today?  ').expect(201);
      expect(res.body).toMatchObject({ childId: LINA._id, senderId: PARENT, senderName: 'Salma', senderRole: 'parent', text: 'Did Lina eat well today?' });
      expect(ctx.conversations.docs[0]).toMatchObject({
        childId: LINA._id,
        childName: 'Lina',
        classroom: 'Butterflies',
        parentId: PARENT,
        lastMessageText: 'Did Lina eat well today?',
        lastSenderName: 'Salma',
        unreadForStaff: 1,
        unreadForParent: 0,
      });
    });

    it("403 for another family's child, and nothing is saved", async () => {
      const res = await send(parent, ADAM._id, 'Hello').expect(403);
      expect(res.body.message).toBe('You can only see your own children');
      expect(ctx.messages.docs).toHaveLength(0);
      await http().get(`/messages/child/${ADAM._id}`).set('Authorization', parent).expect(403);
    });

    it('404 for a child that does not exist', async () => {
      const res = await http().get(`/messages/child/${NOBODY}`).set('Authorization', parent).expect(404);
      expect(res.body.message).toBe('Child not found');
    });

    it('passes its own token on to children-service', async () => {
      await http().get(`/messages/child/${LINA._id}`).set('Authorization', parent).expect(200);
      expect(services.requests).toContainEqual({ path: `/children/${LINA._id}`, authorization: parent });
    });
  });

  describe('a teacher', () => {
    it('sees the children of their own class only', async () => {
      const res = await http().get('/messages/threads').set('Authorization', teacher).expect(200);
      expect(res.body.map((t: { childName: string }) => t.childName)).toEqual(['Adam', 'Lina']);
      expect(services.requests.map((r) => r.path)).toEqual([`/users/${TEACHER}`, '/children/classroom/Butterflies']);
    });

    it('may read and answer a child of their class', async () => {
      await send(parent, LINA._id, 'Hello').expect(201);
      const res = await send(teacher, LINA._id, 'Hello Salma!').expect(201);
      expect(res.body).toMatchObject({ senderRole: 'teacher', senderName: 'Ms Soha' });
      expect(ctx.conversations.docs[0]).toMatchObject({ unreadForStaff: 1, unreadForParent: 1, lastSenderName: 'Ms Soha' });
    });

    it('403 for a child of another class', async () => {
      const res = await send(otherTeacher, LINA._id, 'Hello').expect(403);
      expect(res.body.message).toBe(NOT_YOUR_CLASS);
      expect(ctx.messages.docs).toHaveLength(0);
    });

    it('403 with a clear sentence when they have no class yet', async () => {
      const res = await http().get('/messages/threads').set('Authorization', newTeacher).expect(403);
      expect(res.body.message).toBe(NO_CLASS_YET);
    });
  });

  describe('unread counts', () => {
    it('count the other side\'s messages and go back to 0 when read', async () => {
      await send(parent, LINA._id, 'One').expect(201);
      await send(parent, LINA._id, 'Two').expect(201);
      expect((await http().get('/messages/unread').set('Authorization', teacher)).body).toEqual({ unread: 2 });
      expect((await http().get('/messages/unread').set('Authorization', parent)).body).toEqual({ unread: 0 });

      const list = await http().get('/messages/threads').set('Authorization', teacher).expect(200);
      expect(list.body[0]).toMatchObject({ childName: 'Lina', unread: 2, lastMessageText: 'Two' });

      await http().patch(`/messages/child/${LINA._id}/read`).set('Authorization', teacher).expect(200, { childId: LINA._id, unread: 0 });
      expect((await http().get('/messages/unread').set('Authorization', teacher)).body).toEqual({ unread: 0 });
    });

    it("a teacher's unread total only counts their own class", async () => {
      await send(parent, OMAR._id, 'For the Bees class').expect(201);
      expect((await http().get('/messages/unread').set('Authorization', teacher)).body).toEqual({ unread: 0 });
      expect((await http().get('/messages/unread').set('Authorization', otherTeacher)).body).toEqual({ unread: 1 });
    });
  });

  describe('reading a conversation', () => {
    it('gives the newest page oldest first, and older pages with ?before=', async () => {
      for (const text of ['1', '2', '3', '4', '5']) await send(parent, LINA._id, text).expect(201);

      const page = await http().get(`/messages/child/${LINA._id}?limit=2`).set('Authorization', teacher).expect(200);
      expect(page.body).toMatchObject({ childId: LINA._id, childName: 'Lina', classroom: 'Butterflies', hasMore: true });
      expect(page.body.messages.map((m: { text: string }) => m.text)).toEqual(['4', '5']);

      const older = await http()
        .get(`/messages/child/${LINA._id}?limit=2&before=${page.body.messages[0].createdAt}`)
        .set('Authorization', teacher)
        .expect(200);
      expect(older.body.messages.map((m: { text: string }) => m.text)).toEqual(['2', '3']);

      const oldest = await http()
        .get(`/messages/child/${LINA._id}?limit=2&before=${older.body.messages[0].createdAt}`)
        .set('Authorization', teacher)
        .expect(200);
      expect(oldest.body).toMatchObject({ hasMore: false });
      expect(oldest.body.messages.map((m: { text: string }) => m.text)).toEqual(['1']);
    });

    it('an admin may read any conversation and list them all', async () => {
      await send(parent, LINA._id, 'Hello').expect(201);
      await send(otherParent, ADAM._id, 'Hi').expect(201);
      const list = await http().get('/messages/threads').set('Authorization', admin).expect(200);
      expect(list.body.map((t: { childName: string }) => t.childName)).toEqual(['Adam', 'Lina']);
      await http().get(`/messages/child/${LINA._id}`).set('Authorization', admin).expect(200);
    });
  });

  describe('when a teammate service breaks (fail closed)', () => {
    it('502 when children-service answers with an error, and nothing is saved', async () => {
      services.state.failWith = 500;
      const res = await send(parent, LINA._id, 'Hello').expect(502);
      expect(res.body.message).toBe('children-service answered with an error. Please try again in a moment.');
      expect(ctx.messages.docs).toHaveLength(0);
    });

    it('503 when children-service does not answer at all, and nothing is saved', async () => {
      await services.close();
      const res = await send(parent, LINA._id, 'Hello').expect(503);
      expect(res.body.message).toBe('children-service is not reachable right now. Please try again in a moment.');
      expect(ctx.messages.docs).toHaveLength(0);
      services = await startFakeTeamServices(TEST_JWT_SECRET, [], {}); // so afterEach has something to close
    });
  });
});
