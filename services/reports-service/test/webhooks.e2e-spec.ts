import { createHmac, randomBytes } from 'node:crypto';
import request from 'supertest';
import { cairoDay } from '../src/reports/day.js';
import { bearer, createTestApp, TEST_JWT_SECRET, TEST_WEBHOOK_SECRET } from './helpers/create-test-app.js';
import { startFakeTeamServices, type FakeChild } from './helpers/fake-team-services.js';

const OMAR: FakeChild = { _id: 'aaaaaaaaaaaaaaaaaaaaaaa1', name: 'Omar', classroom: 'Butterflies', parentId: 'parent-1' };
const today = cairoDay(new Date());

const newId = () => `evt_${randomBytes(12).toString('hex')}`;
const messageEvent = (senderRole: 'parent' | 'teacher' = 'parent', id = newId(), sentAt = new Date().toISOString()) => ({
  id,
  type: 'message.created',
  createdAt: sentAt,
  data: {
    messageId: randomBytes(12).toString('hex'),
    childId: OMAR._id,
    childName: 'Omar',
    classroom: 'Butterflies',
    senderRole,
    sentAt,
  },
});

// Signs a body exactly like messaging-service does (src/webhooks/signature.ts there).
function signed(body: string, { secret = TEST_WEBHOOK_SECRET, at = Math.floor(Date.now() / 1000) } = {}) {
  const signature = `sha256=${createHmac('sha256', secret).update(`${at}.${body}`).digest('hex')}`;
  return { 'Content-Type': 'application/json', 'X-Webhook-Timestamp': String(at), 'X-Webhook-Signature': signature };
}

describe('webhooks (reports-service as subscriber)', () => {
  let services: Awaited<ReturnType<typeof startFakeTeamServices>>;
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  const http = () => request(ctx.app.getHttpServer());
  const deliver = (event: object, headers = signed(JSON.stringify(event))) =>
    http().post('/webhooks/messaging').set(headers).send(JSON.stringify(event));

  beforeAll(async () => {
    services = await startFakeTeamServices(TEST_JWT_SECRET, [OMAR], { 'teacher-1': 'Butterflies' });
  });
  afterAll(async () => {
    await services.close();
  });
  beforeEach(async () => {
    ctx = await createTestApp({ servicesUrl: services.url });
  });
  afterEach(async () => {
    await ctx.app.close();
  });

  describe('checking the signature', () => {
    it('accepts an event signed with the shared secret and counts the message', async () => {
      const res = await deliver(messageEvent()).expect(200);
      expect(res.body).toEqual({ received: true, type: 'message.created', counted: true });
      expect(ctx.activity.docs).toHaveLength(1);
      expect(ctx.activity.docs[0]).toMatchObject({ childId: OMAR._id, day: today, fromFamily: 1, fromStaff: 0 });
    });

    it('refuses a wrong secret, a changed body and missing headers (401), and counts nothing', async () => {
      const event = messageEvent();
      const body = JSON.stringify(event);
      const wrong = await deliver(event, signed(body, { secret: 'someone-else-secret-0000' })).expect(401);
      expect(wrong.body).toEqual({ statusCode: 401, message: 'Invalid webhook signature' });

      // Signed, then changed on the way: a teacher message turned into a parent one.
      const changed = { ...event, data: { ...event.data, senderRole: 'teacher' } };
      await deliver(changed, signed(body)).expect(401);

      await http().post('/webhooks/messaging').set('Content-Type', 'application/json').send(body).expect(401);
      const { 'X-Webhook-Signature': _sig, ...noSignature } = signed(body);
      await deliver(event, noSignature as ReturnType<typeof signed>).expect(401);
      const bad = { ...signed(body), 'X-Webhook-Signature': 'sha256=abc' };
      await deliver(event, bad).expect(401);
      expect(ctx.activity.docs).toHaveLength(0);
    });

    it('refuses a request signed more than 5 minutes ago or ahead (a replay)', async () => {
      const event = messageEvent();
      const body = JSON.stringify(event);
      const now = Math.floor(Date.now() / 1000);
      for (const at of [now - 6 * 60, now + 6 * 60]) {
        const res = await deliver(event, signed(body, { at })).expect(401);
        expect(res.body.message).toBe('Webhook request is too old (or its clock is wrong)');
      }
      await deliver(event, signed(body, { at: now - 4 * 60 })).expect(200);
    });

    it('answers 503 when the secret is not set up, instead of accepting anything', async () => {
      await ctx.app.close();
      ctx = await createTestApp({ servicesUrl: services.url, webhookSecret: null });
      const res = await deliver(messageEvent()).expect(503);
      expect(res.body.message).toContain('MESSAGING_WEBHOOK_SECRET');
    });
  });

  describe('handling events', () => {
    it('the same event delivered again (a retry) is counted only once', async () => {
      const event = messageEvent();
      await deliver(event).expect(200);
      const again = await deliver(event).expect(200);
      expect(again.body).toEqual({ received: true, type: 'message.created', counted: false });
      await deliver(event).expect(200);
      expect(ctx.activity.docs).toHaveLength(1);
      expect(ctx.activity.docs[0]).toMatchObject({ fromFamily: 1, eventIds: [event.id] });
    });

    it('counts family and teacher messages apart, on the day they were sent in Cairo', async () => {
      await deliver(messageEvent('parent')).expect(200);
      await deliver(messageEvent('parent')).expect(200);
      await deliver(messageEvent('teacher')).expect(200);
      // 23:30 UTC is already the next day in Cairo (UTC+2).
      await deliver(messageEvent('teacher', newId(), '2026-12-10T23:30:00.000Z')).expect(200);
      const byDay = Object.fromEntries(ctx.activity.docs.map((d) => [d.day, d]));
      expect(byDay[today]).toMatchObject({ fromFamily: 2, fromStaff: 1 });
      expect(byDay['2026-12-11']).toMatchObject({ fromFamily: 0, fromStaff: 1 });
    });

    it('accepts ping and events it does not use, so messaging-service stops retrying them', async () => {
      const ping = { id: newId(), type: 'ping', createdAt: new Date().toISOString(), data: { message: 'Hello' } };
      expect((await deliver(ping).expect(200)).body).toEqual({ received: true, type: 'ping' });
      const read = { ...ping, id: newId(), type: 'conversation.read', data: { childId: OMAR._id } };
      expect((await deliver(read).expect(200)).body).toEqual({ received: true, type: 'conversation.read', ignored: true });
      expect(ctx.activity.docs).toHaveLength(0);
    });

    it('refuses a correctly signed event that is broken (400)', async () => {
      await deliver({ ...messageEvent(), id: 'not-an-event-id' }).expect(400);
      const broken = messageEvent();
      const res = await deliver({ ...broken, data: { ...broken.data, senderRole: 'admin', childId: 'x' } }).expect(400);
      expect(res.body.message).toContain('Bad message.created event');
      expect(ctx.activity.docs).toHaveLength(0);
    });
  });

  describe('the daily report shows the messages of the day', () => {
    it('in the class view and in the family view', async () => {
      await deliver(messageEvent('parent')).expect(200);
      await deliver(messageEvent('teacher')).expect(200);
      const teacher = bearer('teacher', 'teacher-1', 'Ms Soha');
      await http()
        .put(`/reports/child/${OMAR._id}/${today}`)
        .set('Authorization', teacher)
        .send({ mood: 'happy', note: 'A good day.' })
        .expect(200);

      const day = await http().get('/reports/classroom').set('Authorization', teacher).expect(200);
      expect(day.body.children[0].messages).toMatchObject({ fromFamily: 1, fromStaff: 1 });

      const family = await http().get('/reports/my-children').set('Authorization', bearer('parent', 'parent-1')).expect(200);
      expect(family.body[0].reports[0]).toMatchObject({ day: today, mood: 'happy', messages: { fromFamily: 1, fromStaff: 1 } });
      expect(JSON.stringify(family.body)).not.toContain('eventIds');
    });

    it('shows null when there were no messages that day', async () => {
      const res = await http()
        .get('/reports/classroom?day=2026-12-01')
        .set('Authorization', bearer('teacher', 'teacher-1'))
        .expect(200);
      expect(res.body.children[0].messages).toBeNull();
    });
  });
});
