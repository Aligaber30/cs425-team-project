import { createHmac } from 'node:crypto';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { bearer, createTestApp, TEST_JWT_SECRET, TEST_RETRY_DELAYS_MS } from './helpers/create-test-app.js';
import { startFakeTeamServices, type FakeChild } from './helpers/fake-team-services.js';

const PARENT = 'a00000000000000000000001';
const TEACHER = 'b00000000000000000000001';
const LINA: FakeChild = { _id: 'c00000000000000000000001', name: 'Lina', classroom: 'Butterflies', parentId: PARENT };
const MISSING = 'e0000000000000000000000f';

const parent = bearer('parent', PARENT, 'Salma');
const teacher = bearer('teacher', TEACHER, 'Ms Soha');
const admin = bearer('admin', 'd00000000000000000000001', 'Admin');
const SECRET = 'test-secret-0123456789abcdef';

// A subscriber on a real port that writes down every POST and answers with the next status in `answers`
// (then `fallback`), so a test can make it fail a few times and then recover.
async function startSubscriber() {
  const calls: { headers: IncomingHttpHeaders; body: string; at: number }[] = [];
  const state = { answers: [] as number[], fallback: 200 };
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk: Buffer) => (body += chunk.toString()));
    req.on('end', () => {
      calls.push({ headers: req.headers, body, at: Date.now() });
      const status = state.answers.shift() ?? state.fallback;
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/webhooks/messaging`,
    calls,
    state,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

// Waits until `check` is true (the sender works in the background).
async function waitFor(check: () => boolean, timeoutMs = 3000) {
  const until = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > until) throw new Error('waitFor: timed out');
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

const header = (call: { headers: IncomingHttpHeaders }, name: string) => String(call.headers[name.toLowerCase()]);

describe('webhooks (messaging-service as provider)', () => {
  let services: Awaited<ReturnType<typeof startFakeTeamServices>>;
  let subscriber: Awaited<ReturnType<typeof startSubscriber>>;
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  const http = () => request(ctx.app.getHttpServer());
  const addWebhook = (body: object = {}) =>
    http()
      .post('/messages/webhooks')
      .set('Authorization', admin)
      .send({ url: subscriber.url, secret: SECRET, ...body });
  const sendMessage = (text = 'Lina had a great day') =>
    http().post(`/messages/child/${LINA._id}`).set('Authorization', parent).send({ text }).expect(201);
  const delivery = () => ctx.deliveries.docs[0];

  beforeEach(async () => {
    services = await startFakeTeamServices(TEST_JWT_SECRET, [LINA], { [TEACHER]: 'Butterflies' });
    subscriber = await startSubscriber();
    ctx = await createTestApp({ servicesUrl: services.url });
  });
  afterEach(async () => {
    await ctx.app.close();
    await subscriber.close();
    await services.close();
  });

  describe('managing webhooks', () => {
    it('an admin adds one; the full secret is shown once, then only a hint', async () => {
      const made = await http()
        .post('/messages/webhooks')
        .set('Authorization', admin)
        .send({ url: subscriber.url, description: 'reports-service' })
        .expect(201);
      expect(made.body).toMatchObject({
        url: subscriber.url,
        events: ['message.created', 'conversation.read'],
        active: true,
        description: 'reports-service',
      });
      expect(made.body.secret).toMatch(/^whsec_[0-9a-f]{48}$/);
      expect(made.body.secretHint).toBe(`…${String(made.body.secret).slice(-4)}`);

      const list = await http().get('/messages/webhooks').set('Authorization', admin).expect(200);
      expect(list.body).toHaveLength(1);
      expect(list.body[0].secret).toBeUndefined();
      expect(JSON.stringify(list.body)).not.toContain(made.body.secret);
    });

    it('only an admin may see or change webhooks (401, 403)', async () => {
      await http().get('/messages/webhooks').expect(401);
      for (const who of [parent, teacher]) {
        await http().get('/messages/webhooks').set('Authorization', who).expect(403);
        await http().post('/messages/webhooks').set('Authorization', who).send({ url: subscriber.url }).expect(403);
      }
      expect(ctx.webhooks.docs).toHaveLength(0);
    });

    it('refuses a bad address, an unknown event and a short secret', async () => {
      for (const url of ['not a url', 'ftp://example.com/hook', 'localhost:4008/webhooks']) {
        const res = await addWebhook({ url }).expect(400);
        expect(String(res.body.message)).toContain('url must be a full web address');
      }
      const event = await addWebhook({ events: ['message.deleted'] }).expect(400);
      expect(String(event.body.message)).toContain('events can only be: message.created, conversation.read');
      await addWebhook({ events: [] }).expect(400);
      const secret = await addWebhook({ secret: 'short' }).expect(400);
      expect(String(secret.body.message)).toContain('at least 16 characters');
      expect(ctx.webhooks.docs).toHaveLength(0);
    });

    it('404 for an unknown webhook, and deleting one removes its deliveries log too', async () => {
      await http().patch(`/messages/webhooks/${MISSING}`).set('Authorization', admin).send({ active: false }).expect(404);
      await http().post(`/messages/webhooks/${MISSING}/ping`).set('Authorization', admin).expect(404);
      await http().get(`/messages/webhooks/${MISSING}/deliveries`).set('Authorization', admin).expect(404);

      const made = await addWebhook().expect(201);
      await sendMessage();
      await waitFor(() => delivery()?.status === 'delivered');
      await http().delete(`/messages/webhooks/${made.body._id}`).set('Authorization', admin).expect(200);
      expect(ctx.webhooks.docs).toHaveLength(0);
      expect(ctx.deliveries.docs).toHaveLength(0);
    });
  });

  describe('delivering events', () => {
    it('a new chat message is POSTed to the subscriber, signed with HMAC-SHA256', async () => {
      await addWebhook().expect(201);
      const sent = await sendMessage('A private note about Lina');
      await waitFor(() => subscriber.calls.length === 1);

      const call = subscriber.calls[0];
      const timestamp = header(call, 'X-Webhook-Timestamp');
      const expected = `sha256=${createHmac('sha256', SECRET).update(`${timestamp}.${call.body}`).digest('hex')}`;
      expect(header(call, 'X-Webhook-Signature')).toBe(expected);
      expect(Math.abs(Date.now() / 1000 - Number(timestamp))).toBeLessThan(5);
      expect(header(call, 'X-Webhook-Event')).toBe('message.created');
      expect(header(call, 'X-Webhook-Attempt')).toBe('1');
      expect(header(call, 'content-type')).toBe('application/json');

      const event = JSON.parse(call.body);
      expect(event).toMatchObject({
        id: header(call, 'X-Webhook-Id'),
        type: 'message.created',
        data: {
          messageId: sent.body._id,
          childId: LINA._id,
          childName: 'Lina',
          classroom: 'Butterflies',
          senderRole: 'parent',
        },
      });
      expect(event.id).toMatch(/^evt_[0-9a-f]{24}$/);
      // The message text stays between the family and the teachers.
      expect(call.body).not.toContain('A private note');

      await waitFor(() => delivery()?.status === 'delivered');
      expect(delivery()).toMatchObject({ attempts: 1, nextAttemptAt: null, eventId: event.id });
      expect(delivery().log[0]).toMatchObject({ attempt: 1, ok: true, statusCode: 200 });
    });

    it('retries after a failure with waits in between, keeping the same event id, until it works', async () => {
      await addWebhook().expect(201);
      subscriber.state.answers = [500, 503];
      await sendMessage();
      await waitFor(() => delivery()?.status === 'delivered');

      expect(subscriber.calls).toHaveLength(3);
      expect(subscriber.calls.map((c) => header(c, 'X-Webhook-Attempt'))).toEqual(['1', '2', '3']);
      expect(new Set(subscriber.calls.map((c) => header(c, 'X-Webhook-Id'))).size).toBe(1);
      // Each retry waited at least its delay (100 ms, then 150 ms in the tests).
      expect(subscriber.calls[1].at - subscriber.calls[0].at).toBeGreaterThanOrEqual(TEST_RETRY_DELAYS_MS[0] - 5);
      expect(subscriber.calls[2].at - subscriber.calls[1].at).toBeGreaterThanOrEqual(TEST_RETRY_DELAYS_MS[1] - 5);
      expect(delivery().log.map((l: { statusCode: number }) => l.statusCode)).toEqual([500, 503, 200]);
      expect(delivery().log[0].error).toBe('Answered 500');
    });

    it('gives up after 4 tries, and an admin can send a failed delivery again', async () => {
      const made = await addWebhook().expect(201);
      subscriber.state.fallback = 500;
      await sendMessage();
      await waitFor(() => delivery()?.status === 'failed');
      expect(subscriber.calls).toHaveLength(4);
      expect(delivery()).toMatchObject({ attempts: 4, nextAttemptAt: null });

      const log = await http().get(`/messages/webhooks/${made.body._id}/deliveries`).set('Authorization', admin).expect(200);
      expect(log.body).toHaveLength(1);
      expect(log.body[0].log).toHaveLength(4);

      subscriber.state.fallback = 200;
      const id = log.body[0]._id as string;
      await http().post(`/messages/webhooks/deliveries/${id}/redeliver`).set('Authorization', admin).expect(201);
      await waitFor(() => delivery()?.status === 'delivered');
      expect(subscriber.calls).toHaveLength(5);
      expect(header(subscriber.calls[4], 'X-Webhook-Id')).toBe(header(subscriber.calls[0], 'X-Webhook-Id'));
      const again = await http().post(`/messages/webhooks/deliveries/${id}/redeliver`).set('Authorization', admin).expect(400);
      expect(again.body.message).toBe('Only a failed delivery can be sent again');
    });

    it('a subscriber that is down does not slow down or break the chat', async () => {
      await subscriber.close();
      await addWebhook().expect(201);
      const started = Date.now();
      await sendMessage();
      expect(Date.now() - started).toBeLessThan(500);
      await waitFor(() => delivery()?.attempts >= 1);
      expect(delivery().status).toBe('pending');
      expect(delivery().log[0]).toMatchObject({ ok: false, statusCode: 0, error: 'Not reachable (ECONNREFUSED)' });
      subscriber = await startSubscriber(); // so afterEach has something to close
    });

    it('sends only the events a webhook asked for', async () => {
      await addWebhook({ events: ['conversation.read'] }).expect(201);
      await sendMessage();
      await http().patch(`/messages/child/${LINA._id}/read`).set('Authorization', teacher).expect(200);
      await waitFor(() => subscriber.calls.length === 1);
      await new Promise((resolve) => setTimeout(resolve, 100)); // nothing else arrives
      expect(subscriber.calls).toHaveLength(1);
      expect(JSON.parse(subscriber.calls[0].body)).toMatchObject({
        type: 'conversation.read',
        data: { childId: LINA._id, classroom: 'Butterflies', readBy: 'teacher' },
      });
    });

    it('a switched-off webhook gets nothing, and switching it off stops waiting retries', async () => {
      const made = await addWebhook().expect(201);
      const id = made.body._id as string;
      subscriber.state.fallback = 500;
      await sendMessage();
      await waitFor(() => delivery()?.attempts === 1);
      await http().patch(`/messages/webhooks/${id}`).set('Authorization', admin).send({ active: false }).expect(200);
      await waitFor(() => delivery()?.status === 'failed');
      expect(subscriber.calls).toHaveLength(1);
      expect(delivery().log[1].error).toBe('The webhook was deleted or switched off');

      await sendMessage('Another one');
      await new Promise((resolve) => setTimeout(resolve, 100));
      expect(ctx.deliveries.docs).toHaveLength(1);
      const ping = await http().post(`/messages/webhooks/${id}/ping`).set('Authorization', admin).expect(400);
      expect(ping.body.message).toBe('This webhook is switched off. Switch it on to send a test.');
    });

    it('"Send a test" POSTs a ping event at once', async () => {
      const made = await addWebhook().expect(201);
      subscriber.state.fallback = 200;
      await http().post(`/messages/webhooks/${made.body._id}/ping`).set('Authorization', admin).expect(201);
      await waitFor(() => subscriber.calls.length === 1);
      expect(JSON.parse(subscriber.calls[0].body)).toMatchObject({ type: 'ping', data: { message: 'Hello from messaging-service' } });
      expect(header(subscriber.calls[0], 'X-Webhook-Event')).toBe('ping');
    });
  });
});
