import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { bearer, createTestApp } from './helpers/create-test-app.js';

// The login rules over real HTTP:
//   admin   - may create, update and delete, and read everything
//   teacher - may read children in any class, may not change anything
//   parent  - may read only their own children (child.parentId === token sub)
//   nobody  - 401 without a valid token
const ADMIN = bearer('admin');
const TEACHER = bearer('teacher');
const PARENT_1 = bearer('parent', 'parent-1');
const PARENT_2 = bearer('parent', 'parent-2');

const childOf = (parentId: string, code: string, classroom = 'Butterflies') => ({
  code,
  name: `Child ${code}`,
  age: 4,
  parentId,
  classroom,
});

describe('children-service login rules (e2e)', () => {
  let app: INestApplication<App>;
  let http: ReturnType<typeof request>;
  let p1Child: { _id: string; code: string };
  let p2Child: { _id: string; code: string };

  beforeEach(async () => {
    ({ app } = await createTestApp());
    http = request(app.getHttpServer());
    // Two children with different parents, in different classes.
    p1Child = (
      await http.post('/children').set('Authorization', ADMIN).send(childOf('parent-1', 'P1-A'))
    ).body;
    p2Child = (
      await http
        .post('/children')
        .set('Authorization', ADMIN)
        .send(childOf('parent-2', 'P2-A', 'Bees'))
    ).body;
  });

  afterEach(async () => {
    await app.close();
  });

  describe('no valid token -> 401', () => {
    it.each([
      ['GET', '/children'],
      ['GET', '/children/classroom/Butterflies'],
      ['GET', '/children/parent/parent-1'],
      ['GET', '/children/code/P1-A'],
      ['POST', '/children'],
    ])('%s %s without a token', async (method, path) => {
      const res = await http[method.toLowerCase() as 'get' | 'post'](path).expect(401);
      expect(res.body).toEqual({ statusCode: 401, message: 'Please log in first' });
    });

    it('GET, PATCH and DELETE /children/:id without a token', async () => {
      await http.get(`/children/${p1Child._id}`).expect(401);
      await http.patch(`/children/${p1Child._id}`).send({ age: 5 }).expect(401);
      await http.delete(`/children/${p1Child._id}`).expect(401);
    });

    it('a token signed with another secret', async () => {
      const forged = new JwtService({ secret: 'not-the-shared-secret' }).sign({
        sub: 'x',
        role: 'admin',
        name: 'Forged',
      });
      const res = await http
        .get('/children')
        .set('Authorization', `Bearer ${forged}`)
        .expect(401);
      expect(res.body.message).toBe('Your login has expired, please log in again');
    });

    it('an expired token', async () => {
      const expired = new JwtService({ secret: 'e2e-test-secret-not-used-anywhere-else' }).sign({
        sub: 'a',
        role: 'admin',
        name: 'Old',
        exp: Math.floor(Date.now() / 1000) - 60,
      });
      await http.get('/children').set('Authorization', `Bearer ${expired}`).expect(401);
    });
  });

  describe('only admins can create, update or delete', () => {
    it('admin can create, update and delete', async () => {
      const created = await http
        .post('/children')
        .set('Authorization', ADMIN)
        .send(childOf('parent-3', 'NEW-1'))
        .expect(201);
      await http
        .patch(`/children/${created.body._id}`)
        .set('Authorization', ADMIN)
        .send({ age: 5 })
        .expect(200);
      await http
        .delete(`/children/${created.body._id}`)
        .set('Authorization', ADMIN)
        .expect(200);
    });

    it.each([
      ['teacher', TEACHER],
      ['parent', PARENT_1],
    ])('%s gets 403 for create, update and delete', async (_role, token) => {
      const forbidden = { statusCode: 403, message: 'You do not have access to this' };
      expect(
        (await http.post('/children').set('Authorization', token).send(childOf('parent-1', 'X')).expect(403)).body,
      ).toEqual(forbidden);
      // Even their "own" child cannot be changed by a parent.
      await http
        .patch(`/children/${p1Child._id}`)
        .set('Authorization', token)
        .send({ age: 5 })
        .expect(403);
      await http.delete(`/children/${p1Child._id}`).set('Authorization', token).expect(403);
      // Nothing changed.
      const after = await http.get(`/children/${p1Child._id}`).set('Authorization', ADMIN);
      expect(after.body.age).toBe(4);
    });
  });

  describe('a teacher can read children in any class', () => {
    it('lists all children', async () => {
      const res = await http.get('/children').set('Authorization', TEACHER).expect(200);
      expect(res.body).toHaveLength(2);
    });

    it.each(['Butterflies', 'Bees'])('reads the %s class', async (classroom) => {
      const res = await http
        .get(`/children/classroom/${classroom}`)
        .set('Authorization', TEACHER)
        .expect(200);
      expect(res.body).toHaveLength(1);
    });

    it("reads any child by id, by code and by parent", async () => {
      await http.get(`/children/${p2Child._id}`).set('Authorization', TEACHER).expect(200);
      await http.get('/children/code/P2-A').set('Authorization', TEACHER).expect(200);
      await http.get('/children/parent/parent-2').set('Authorization', TEACHER).expect(200);
    });
  });

  describe('a parent can only read their own children', () => {
    it('reads their own child by id, by QR code and their own list', async () => {
      await http.get(`/children/${p1Child._id}`).set('Authorization', PARENT_1).expect(200);
      await http.get('/children/code/P1-A').set('Authorization', PARENT_1).expect(200);
      const list = await http
        .get('/children/parent/parent-1')
        .set('Authorization', PARENT_1)
        .expect(200);
      expect(list.body.map((c: { code: string }) => c.code)).toEqual(['P1-A']);
    });

    it("gets 403 for another parent's child by id, by code and by list", async () => {
      const own = { statusCode: 403, message: 'You can only see your own children' };
      expect(
        (await http.get(`/children/${p2Child._id}`).set('Authorization', PARENT_1).expect(403)).body,
      ).toEqual(own);
      await http.get('/children/code/P2-A').set('Authorization', PARENT_1).expect(403);
      await http.get('/children/parent/parent-2').set('Authorization', PARENT_1).expect(403);
    });

    it('the other parent sees only their own child', async () => {
      await http.get(`/children/${p2Child._id}`).set('Authorization', PARENT_2).expect(200);
      await http.get(`/children/${p1Child._id}`).set('Authorization', PARENT_2).expect(403);
    });

    it('gets 403 for the full list and for class lists', async () => {
      await http.get('/children').set('Authorization', PARENT_1).expect(403);
      await http.get('/children/classroom/Butterflies').set('Authorization', PARENT_1).expect(403);
    });
  });
});
