import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { bearer, createTestApp } from './helpers/create-test-app.js';

// Every endpoint over real HTTP, with the pipe, filter, interceptor and middleware
// all active, against an in-memory fake database.
// Requests here are sent as an admin, who may call every route; the per-role rules
// are tested in children-auth.e2e-spec.ts.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MISSING_ID = '000000000000000000000000';

const childA = {
  code: 'TEST-A',
  name: 'Child A',
  age: 4,
  parentId: 'parent-1',
  classroom: 'Butterflies',
};

describe('children-service (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request.agent>;

  beforeEach(async () => {
    ({ app } = await createTestApp());
    http = request.agent(app.getHttpServer()).set('Authorization', bearer('admin'));
  });

  afterEach(async () => {
    await app.close();
  });

  const create = (body: object) => http.post('/children').send(body);

  describe('Task 3 behaviour is unchanged', () => {
    it('creates, reads, lists, updates and deletes a child', async () => {
      const created = await create(childA).expect(201);
      expect(created.body).toMatchObject({ ...childA, photoUrl: '' });
      const id = created.body._id as string;

      const list = await http.get('/children').expect(200);
      expect(Array.isArray(list.body)).toBe(true);
      expect(list.body).toHaveLength(1);

      await http.get(`/children/${id}`).expect(200).expect((r) => {
        expect(r.body.code).toBe('TEST-A');
      });
      await http.get('/children/code/TEST-A').expect(200).expect((r) => {
        expect(r.body._id).toBe(id);
      });
      await http.get('/children/classroom/Butterflies').expect(200).expect((r) => {
        expect(r.body).toHaveLength(1);
      });
      await http.get('/children/parent/parent-1').expect(200).expect((r) => {
        expect(r.body).toHaveLength(1);
      });
      await http.get('/children/parent/nobody').expect(200).expect((r) => {
        expect(r.body).toEqual([]);
      });

      const updated = await http
        .patch(`/children/${id}`)
        .send({ age: 5, classroom: 'Bees' })
        .expect(200);
      expect(updated.body).toMatchObject({ age: 5, classroom: 'Bees', name: 'Child A' });

      await http.delete(`/children/${id}`).expect(200).expect((r) => {
        expect(r.body._id).toBe(id);
      });
      await http.get(`/children/${id}`).expect(404);
    });

    it('accepts age sent as text and drops unknown fields', async () => {
      const res = await create({ ...childA, age: '3', role: 'admin' }).expect(201);
      expect(res.body.age).toBe(3);
      expect(res.body).not.toHaveProperty('role');
    });
  });

  describe('ParseObjectIdPipe', () => {
    it.each([
      ['GET', 'get'],
      ['PATCH', 'patch'],
      ['DELETE', 'delete'],
    ] as const)('%s /children/abc -> 400 before reaching the database', async (_m, method) => {
      const res = await http[method]('/children/abc').send({ age: 4 }).expect(400);
      expect(res.body).toEqual({ statusCode: 400, message: 'Invalid id: abc' });
    });

    it('does not apply to /children/code/:code', async () => {
      await create(childA).expect(201);
      await http.get('/children/code/TEST-A').expect(200);
    });
  });

  describe('AllExceptionsFilter: every error is { statusCode, message }', () => {
    it('404 for an unknown id', async () => {
      const res = await http.get(`/children/${MISSING_ID}`).expect(404);
      expect(res.body).toEqual({ statusCode: 404, message: 'Child not found' });
    });

    it('404 for an unknown code', async () => {
      const res = await http.get('/children/code/NOPE').expect(404);
      expect(res.body).toEqual({ statusCode: 404, message: 'No child with code NOPE' });
    });

    it('404 for PATCH and DELETE on a missing child', async () => {
      await http.patch(`/children/${MISSING_ID}`).send({ age: 4 }).expect(404);
      await http.delete(`/children/${MISSING_ID}`).expect(404);
    });

    it('409 for a duplicate code on create', async () => {
      await create(childA).expect(201);
      const res = await create({ ...childA, name: 'Other' }).expect(409);
      expect(res.body).toEqual({
        statusCode: 409,
        message: 'A child with code TEST-A already exists',
      });
    });

    it('409 when an update takes another child\'s code', async () => {
      await create(childA).expect(201);
      const b = await create({ ...childA, code: 'TEST-B' }).expect(201);
      const res = await http
        .patch(`/children/${b.body._id}`)
        .send({ code: 'TEST-A' })
        .expect(409);
      expect(res.body.statusCode).toBe(409);
    });

    it('400 with validation messages joined into one sentence', async () => {
      const res = await create({ ...childA, age: 9, name: '' }).expect(400);
      expect(res.body).toEqual({
        statusCode: 400,
        message: 'name should not be empty; age must not be greater than 6',
      });
    });

    it('400 for an invalid update', async () => {
      const created = await create(childA).expect(201);
      const res = await http
        .patch(`/children/${created.body._id}`)
        .send({ age: 0 })
        .expect(400);
      expect(res.body).toEqual({ statusCode: 400, message: 'age must not be less than 1' });
    });

    it('404 in the same shape for an unknown route', async () => {
      const res = await http.get('/nothing-here').expect(404);
      expect(Object.keys(res.body)).toEqual(['statusCode', 'message']);
    });
  });

  describe('RequestIdMiddleware', () => {
    it('adds an X-Request-Id to successful responses', async () => {
      const res = await http.get('/children').expect(200);
      expect(res.headers['x-request-id']).toMatch(UUID);
    });

    it('adds it to error responses and unknown routes too', async () => {
      const bad = await http.get('/children/abc').expect(400);
      expect(bad.headers['x-request-id']).toMatch(UUID);
      const unknown = await http.get('/nothing-here').expect(404);
      expect(unknown.headers['x-request-id']).toMatch(UUID);
    });

    it('reuses the caller\'s request id', async () => {
      const res = await http
        .get('/children')
        .set('X-Request-Id', 'scan-42')
        .expect(200);
      expect(res.headers['x-request-id']).toBe('scan-42');
    });
  });
});
