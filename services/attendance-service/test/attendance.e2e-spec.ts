import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { createTestApp } from './helpers/create-test-app.js';
import { GOOD_TOKEN, MARIAM, startFakeChildrenService } from './helpers/fake-children-service.js';

// Every endpoint over real HTTP, against an in-memory database and a fake
// children-service that answers real HTTP requests.
const MISSING_ID = '000000000000000000000000';

describe('attendance-service (e2e)', () => {
  let children: Awaited<ReturnType<typeof startFakeChildrenService>>;
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;

  beforeAll(async () => {
    children = await startFakeChildrenService();
  });
  afterAll(async () => {
    await children.close();
  });
  beforeEach(async () => {
    children.received.length = 0;
    ({ app } = await createTestApp(children.url));
    http = request(app.getHttpServer());
  });
  afterEach(async () => {
    await app.close();
  });

  const scan = (code: unknown, token: string | null = GOOD_TOKEN) => {
    const req = http.post('/attendance/scan');
    return (token ? req.set('Authorization', token) : req).send({ code });
  };

  describe('POST /attendance/scan', () => {
    it('check-in, then check-out, then already complete', async () => {
      const first = await scan('WWS-0001').expect(200);
      expect(first.body).toMatchObject({
        action: 'check-in',
        message: 'Mariam checked in successfully.',
        child: { _id: MARIAM._id, code: 'WWS-0001', name: 'Mariam', classroom: 'Butterflies' },
        attendance: { childId: MARIAM._id, status: 'present', checkOutTime: null },
      });
      expect(first.body.attendance.checkInTime).toEqual(expect.any(String));

      const second = await scan('WWS-0001').expect(200);
      expect(second.body.action).toBe('check-out');
      expect(second.body.message).toBe('Mariam checked out successfully.');
      expect(second.body.attendance._id).toBe(first.body.attendance._id);
      expect(second.body.attendance.checkOutTime).toEqual(expect.any(String));

      const third = await scan('WWS-0001').expect(200);
      expect(third.body.action).toBe('already-complete');
      expect(third.body.message).toBe('Mariam already checked in and out today.');

      const history = await http.get(`/attendance/child/${MARIAM._id}`).expect(200);
      expect(history.body).toHaveLength(1);
    });

    it("asks children-service for the code and passes the teacher's token on", async () => {
      await scan('WWS-0001').expect(200);
      expect(children.received).toHaveLength(1);
      expect(children.received[0].url).toBe('/children/code/WWS-0001');
      expect(children.received[0].headers.authorization).toBe(GOOD_TOKEN);
    });

    it('unknown code -> 404, and no record is created', async () => {
      const res = await scan('NOPE').expect(404);
      expect(res.body.message).toBe('No child found for code "NOPE"');
      expect((await http.get('/attendance')).body).toEqual([]);
    });

    it("children-service's 401 and 403 are passed back to the caller", async () => {
      expect((await scan('WWS-0001', null).expect(401)).body.message).toBe('Please log in first');
      expect((await scan('WWS-0001', 'Bearer wrong').expect(401)).body.message).toBe('Please log in first');
      expect((await scan('FORBIDDEN').expect(403)).body.message).toBe('You can only see your own children');
    });

    it('children-service not answering -> 503', async () => {
      const res = await scan('DOWN').expect(503);
      expect(res.body.message).toBe('children-service is not reachable');
    });

    it('missing or empty code -> 400 before children-service is asked', async () => {
      await scan(undefined).expect(400);
      await scan('').expect(400);
      await scan(42).expect(400);
      expect(children.received).toHaveLength(0);
    });
  });

  describe('records made by hand', () => {
    const absent = { childId: 'child-1', date: '2026-12-14', status: 'absent' };

    it('creates, lists, updates and deletes a record', async () => {
      const created = await http.post('/attendance').send(absent).expect(201);
      expect(created.body).toMatchObject({ childId: 'child-1', status: 'absent', checkInTime: null, checkOutTime: null });
      const id = created.body._id;

      const list = await http.get('/attendance').expect(200);
      expect(Array.isArray(list.body)).toBe(true);
      expect(list.body).toHaveLength(1);

      const updated = await http.patch(`/attendance/${id}`).send({ status: 'present', checkInTime: '2026-12-14T08:10:00Z' }).expect(200);
      expect(updated.body).toMatchObject({ status: 'present', checkInTime: '2026-12-14T08:10:00.000Z' });

      const deleted = await http.delete(`/attendance/${id}`).expect(200);
      expect(deleted.body._id).toBe(id);
      await http.delete(`/attendance/${id}`).expect(404);
    });

    it('GET /attendance lists newest first; /child/:childId filters by child', async () => {
      await http.post('/attendance').send({ ...absent, date: '2026-12-10' });
      await http.post('/attendance').send({ ...absent, childId: 'child-2', date: '2026-12-12' });
      await http.post('/attendance').send({ ...absent, date: '2026-12-13' });
      const all = (await http.get('/attendance').expect(200)).body;
      expect(all.map((r: { date: string }) => r.date.slice(0, 10))).toEqual(['2026-12-13', '2026-12-12', '2026-12-10']);
      const one = (await http.get('/attendance/child/child-1').expect(200)).body;
      expect(one).toHaveLength(2);
      expect((await http.get('/attendance/child/nobody').expect(200)).body).toEqual([]);
    });

    it('rejects invalid bodies with 400 and drops unknown fields', async () => {
      const bad = await http.post('/attendance').send({ ...absent, status: 'late', date: 'yesterday' }).expect(400);
      expect(bad.body.message).toEqual(
        expect.arrayContaining(['status must be present or absent', 'date must be a valid date']),
      );
      await http.post('/attendance').send({}).expect(400);
      const ok = await http.post('/attendance').send({ ...absent, hacker: true }).expect(201);
      expect(ok.body).not.toHaveProperty('hacker');
    });

    it('malformed id -> 400, missing id -> 404', async () => {
      expect((await http.patch('/attendance/abc').send({}).expect(400)).body.message).toBe('Invalid id: abc');
      await http.delete('/attendance/abc').expect(400);
      expect((await http.patch(`/attendance/${MISSING_ID}`).send({}).expect(404)).body.message).toBe('Record not found');
      await http.delete(`/attendance/${MISSING_ID}`).expect(404);
    });
  });
});
