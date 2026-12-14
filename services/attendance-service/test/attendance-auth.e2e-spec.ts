import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { bearer, createTestApp, TEST_JWT_SECRET } from './helpers/create-test-app.js';
import { MARIAM, startFakeChildrenService } from './helpers/fake-children-service.js';

// The login rules over real HTTP:
//   admin   - everything
//   teacher - scan, create and update records, read all records; may not delete
//   parent  - read only their own child's records
//   nobody  - 401 without a valid token
const ADMIN = bearer('admin');
const TEACHER = bearer('teacher');
const OWN_PARENT = bearer('parent', MARIAM.parentId);
const OTHER_PARENT = bearer('parent', 'p2');
const FORBIDDEN = 'You do not have access to this';

describe('attendance-service login rules (e2e)', () => {
  let children: Awaited<ReturnType<typeof startFakeChildrenService>>;
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  let recordId: string;

  beforeAll(async () => {
    children = await startFakeChildrenService();
  });
  afterAll(async () => {
    await children.close();
  });
  beforeEach(async () => {
    ({ app } = await createTestApp(children.url));
    http = request(app.getHttpServer());
    recordId = (await http.post('/attendance/scan').set('Authorization', TEACHER).send({ code: 'WWS-0001' })).body
      .attendance._id;
  });
  afterEach(async () => {
    await app.close();
  });

  describe('no valid token -> 401', () => {
    it.each([
      ['post', '/attendance/scan'],
      ['post', '/attendance'],
      ['get', '/attendance'],
      ['get', `/attendance/child/${MARIAM._id}`],
      ['patch', '/attendance/000000000000000000000000'],
      ['delete', '/attendance/000000000000000000000000'],
    ] as const)('%s %s', async (method, path) => {
      const res = await http[method](path).send({}).expect(401);
      expect(res.body.message).toBe('Please log in first');
    });

    it('a token signed with another secret, or an expired one', async () => {
      const forged = new JwtService({ secret: 'not-the-shared-secret' }).sign({ sub: 'x', role: 'admin', name: 'x' });
      await http.get('/attendance').set('Authorization', `Bearer ${forged}`).expect(401);
      const expired = new JwtService({ secret: TEST_JWT_SECRET }).sign({
        sub: 'a',
        role: 'admin',
        name: 'Old',
        exp: Math.floor(Date.now() / 1000) - 60,
      });
      const res = await http.get('/attendance').set('Authorization', `Bearer ${expired}`).expect(401);
      expect(res.body.message).toBe('Your login has expired, please log in again');
    });
  });

  it('GET /attendance/summary is open without a login and shows only counts', async () => {
    const res = await http.get('/attendance/summary').expect(200);
    expect(res.body).toEqual({
      date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      atNursery: 1,
      pickedUp: 0,
      absent: 0,
      total: 1,
      updatedAt: expect.any(String),
    });
    expect(JSON.stringify(res.body)).not.toContain(MARIAM._id);
  });

  describe('admin', () => {
    it('can do everything, including delete', async () => {
      await http.post('/attendance/scan').set('Authorization', ADMIN).send({ code: 'WWS-0001' }).expect(200);
      await http.get('/attendance').set('Authorization', ADMIN).expect(200);
      await http.patch(`/attendance/${recordId}`).set('Authorization', ADMIN).send({ status: 'present' }).expect(200);
      await http.delete(`/attendance/${recordId}`).set('Authorization', ADMIN).expect(200);
    });
  });

  describe('teacher', () => {
    it('can scan, create, update and read everything', async () => {
      await http
        .post('/attendance')
        .set('Authorization', TEACHER)
        .send({ childId: 'c2', date: '2026-12-14', status: 'absent' })
        .expect(201);
      await http.patch(`/attendance/${recordId}`).set('Authorization', TEACHER).send({ status: 'present' }).expect(200);
      await http.get('/attendance').set('Authorization', TEACHER).expect(200);
      await http.get(`/attendance/child/${MARIAM._id}`).set('Authorization', TEACHER).expect(200);
    });

    it('may not delete', async () => {
      const res = await http.delete(`/attendance/${recordId}`).set('Authorization', TEACHER).expect(403);
      expect(res.body.message).toBe(FORBIDDEN);
    });
  });

  describe('parent', () => {
    it("reads their own child's records (checked with children-service)", async () => {
      const res = await http.get(`/attendance/child/${MARIAM._id}`).set('Authorization', OWN_PARENT).expect(200);
      expect(res.body).toHaveLength(1);
      expect(children.received.at(-1)).toMatchObject({ url: `/children/${MARIAM._id}` });
    });

    it("gets 403 for another parent's child", async () => {
      const res = await http.get(`/attendance/child/${MARIAM._id}`).set('Authorization', OTHER_PARENT).expect(403);
      expect(res.body.message).toBe('You can only see your own children');
    });

    it('gets 404 for a child that does not exist', async () => {
      await http.get('/attendance/child/000000000000000000000000').set('Authorization', OWN_PARENT).expect(404);
    });

    it.each([
      ['post', '/attendance/scan', { code: 'WWS-0001' }],
      ['post', '/attendance', { childId: 'c', date: '2026-12-14', status: 'absent' }],
      ['get', '/attendance', undefined],
      ['patch', '/attendance/000000000000000000000000', {}],
      ['delete', '/attendance/000000000000000000000000', undefined],
    ] as const)('gets 403 for %s %s', async (method, path, body) => {
      const res = await http[method](path).set('Authorization', OWN_PARENT).send(body ?? {}).expect(403);
      expect(res.body.message).toBe(FORBIDDEN);
    });
  });
});
