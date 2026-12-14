import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { bearer, createTestApp } from './helpers/create-test-app.js';
import { MARIAM, startFakeChildrenService } from './helpers/fake-children-service.js';

// Every endpoint over real HTTP, with the guards, filter, interceptor, middleware
// and validation active, against an in-memory database and a fake children-service
// that answers real HTTP requests. Requests are sent as a teacher or an admin;
// the per-role rules are in attendance-auth.e2e-spec.ts.
const MISSING_ID = '000000000000000000000000';
const TEACHER = bearer('teacher');
const ADMIN = bearer('admin');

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

  const scan = (code: unknown, token = TEACHER) =>
    http.post('/attendance/scan').set('Authorization', token).send({ code });

  describe('POST /attendance/scan', () => {
    it('check-in, then check-out, then already complete', async () => {
      const first = await scan('WWS-0001').expect(200);
      expect(first.body).toMatchObject({
        action: 'check-in',
        message: 'Mariam checked in successfully.',
        child: { _id: MARIAM._id, code: 'WWS-0001', name: 'Mariam', classroom: 'Butterflies' },
        attendance: { childId: MARIAM._id, status: 'present', checkOutTime: null },
      });
      const second = await scan('WWS-0001').expect(200);
      expect(second.body.action).toBe('check-out');
      expect(second.body.attendance._id).toBe(first.body.attendance._id);
      const third = await scan('WWS-0001').expect(200);
      expect(third.body.action).toBe('already-complete');

      const history = await http.get(`/attendance/child/${MARIAM._id}`).set('Authorization', TEACHER).expect(200);
      expect(history.body).toHaveLength(1);
    });

    it("asks children-service for the code and passes the teacher's token on", async () => {
      await scan('WWS-0001').expect(200);
      expect(children.received).toHaveLength(1);
      expect(children.received[0].url).toBe('/children/code/WWS-0001');
      expect(children.received[0].headers.authorization).toBe(TEACHER);
    });

    it('unknown code -> 404, and no record is created', async () => {
      const res = await scan('NOPE').expect(404);
      expect(res.body.message).toBe('No child found for code "NOPE"');
      expect((await http.get('/attendance').set('Authorization', TEACHER)).body).toEqual([]);
    });

    it('children-service not answering -> 503', async () => {
      expect((await scan('DOWN').expect(503)).body.message).toBe('children-service is not reachable');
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
    const create = (body: object) => http.post('/attendance').set('Authorization', TEACHER).send(body);

    it('creates, lists, updates and deletes a record', async () => {
      const created = await create(absent).expect(201);
      expect(created.body).toMatchObject({ childId: 'child-1', status: 'absent', checkInTime: null, checkOutTime: null });
      const id = created.body._id;

      const list = await http.get('/attendance').set('Authorization', TEACHER).expect(200);
      expect(list.body).toHaveLength(1);

      const updated = await http
        .patch(`/attendance/${id}`)
        .set('Authorization', TEACHER)
        .send({ status: 'present', checkInTime: '2026-12-14T08:10:00Z' })
        .expect(200);
      expect(updated.body).toMatchObject({ status: 'present', checkInTime: '2026-12-14T08:10:00.000Z' });

      await http.delete(`/attendance/${id}`).set('Authorization', ADMIN).expect(200);
      await http.delete(`/attendance/${id}`).set('Authorization', ADMIN).expect(404);
    });

    it('GET /attendance lists newest first; ?date= gives one day; /child/:childId filters', async () => {
      await create({ ...absent, date: '2026-12-10T09:00:00' });
      await create({ ...absent, childId: 'child-2', date: '2026-12-12T09:00:00' });
      await create({ ...absent, date: '2026-12-13T09:00:00' });
      const all = (await http.get('/attendance').set('Authorization', TEACHER).expect(200)).body;
      expect(all.map((r: { childId: string }) => r.childId)).toEqual(['child-1', 'child-2', 'child-1']);
      const day = (await http.get('/attendance?date=2026-12-12').set('Authorization', TEACHER).expect(200)).body;
      expect(day.map((r: { childId: string }) => r.childId)).toEqual(['child-2']);
      const one = (await http.get('/attendance/child/child-1').set('Authorization', TEACHER).expect(200)).body;
      expect(one).toHaveLength(2);
    });
  });

  describe('building blocks', () => {
    it('errors have one shape: { statusCode, message, path, timestamp }', async () => {
      const res = await http
        .post('/attendance')
        .set('Authorization', TEACHER)
        .send({ childId: 'c', date: 'yesterday', status: 'late' })
        .expect(400);
      expect(res.body).toEqual({
        statusCode: 400,
        message: expect.stringMatching(/date must be a valid date|status must be present or absent/),
        path: '/attendance',
        timestamp: expect.any(String),
      });
      expect(res.body.message).toContain('; ');
    });

    it('drops fields the DTO does not declare', async () => {
      const ok = await http
        .post('/attendance')
        .set('Authorization', TEACHER)
        .send({ childId: 'c', date: '2026-12-14', status: 'absent', hacker: true })
        .expect(201);
      expect(ok.body).not.toHaveProperty('hacker');
    });

    it('ParseObjectIdPipe: malformed id -> 400, missing id -> 404', async () => {
      const bad = await http.patch('/attendance/abc').set('Authorization', TEACHER).send({}).expect(400);
      expect(bad.body.message).toBe('Invalid id: abc');
      const missing = await http.patch(`/attendance/${MISSING_ID}`).set('Authorization', TEACHER).send({}).expect(404);
      expect(missing.body.message).toBe('Record not found');
    });

    it('ParseDayPipe: a bad ?date= -> 400', async () => {
      const res = await http.get('/attendance?date=14-12-2026').set('Authorization', TEACHER).expect(400);
      expect(res.body.message).toBe('date must be a day like 2026-12-14, got "14-12-2026"');
    });

    it('TimingInterceptor: X-Response-Time on answers and on errors', async () => {
      const ok = await http.get('/attendance').set('Authorization', TEACHER).expect(200);
      expect(ok.headers['x-response-time']).toMatch(/^\d+ms$/);
      const notFound = await http.patch(`/attendance/${MISSING_ID}`).set('Authorization', TEACHER).send({});
      expect(notFound.headers['x-response-time']).toMatch(/^\d+ms$/);
    });
  });
});
