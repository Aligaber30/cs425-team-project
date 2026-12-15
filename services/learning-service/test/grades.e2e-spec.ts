import { INestApplication } from '@nestjs/common';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { bearer, createTestApp } from './helpers/create-test-app.js';

// Integration with Hala's children-service, played here by a small fake on a real port:
// parent-1 is the parent of OWN, every other child belongs to somebody else.
const OWN = 'a'.repeat(24);
const OTHER = 'b'.repeat(24);
const MISSING = 'c'.repeat(24);
const BROKEN = 'd'.repeat(24);
const SLOW = 'e'.repeat(24);
const TEACHER = bearer('teacher');
const PARENT = bearer('parent', 'parent-1');
const grade = { childId: OWN, subject: 'Drawing', grade: 'excellent', note: 'Lovely colours' };

describe('grades (e2e)', () => {
  let children: Server;
  let seen: { url?: string; authorization?: string }[];
  let app: INestApplication<App>;
  let grades: Awaited<ReturnType<typeof createTestApp>>['grades'];
  let http: ReturnType<typeof request>;

  beforeAll(async () => {
    children = createServer((req, res) => {
      seen.push({ url: req.url, authorization: req.headers.authorization });
      const id = req.url?.split('/').pop();
      if (id === SLOW) return; // never answers
      const isParent = req.headers.authorization === PARENT;
      res.statusCode = id === MISSING ? 404 : id === BROKEN ? 500 : isParent && id !== OWN ? 403 : 200;
      res.end('{}');
    });
    await new Promise<void>((resolve) => children.listen(0, '127.0.0.1', resolve));
  });
  afterAll(() => {
    children.closeAllConnections();
    children.close();
  });

  beforeEach(async () => {
    seen = [];
    const { port } = children.address() as AddressInfo;
    ({ app, grades } = await createTestApp(`http://127.0.0.1:${port}/`));
    http = request(app.getHttpServer());
  });
  afterEach(() => app.close());

  it("saves a grade after asking children-service with the teacher's own token", async () => {
    const { body } = await http.post('/grades').set('Authorization', TEACHER).send(grade).expect(201);
    expect(body).toMatchObject({ ...grade, teacherId: 'teacher-1', teacherName: 'Test teacher' });
    expect(seen).toEqual([{ url: `/children/${OWN}`, authorization: TEACHER }]);
  });

  it.each([
    ['a child that does not exist', MISSING, 404],
    ['an error in children-service', BROKEN, 502],
    ['no answer in time', SLOW, 503],
  ])('%s: the grade is not saved', async (_name, childId, status) => {
    await http.post('/grades').set('Authorization', TEACHER).send({ ...grade, childId }).expect(status);
    expect(grades.docs).toHaveLength(0);
  });

  it("a parent reads their own child's grades, never another child's", async () => {
    await http.post('/grades').set('Authorization', TEACHER).send(grade);
    await http.post('/grades').set('Authorization', TEACHER).send({ ...grade, childId: OTHER });
    const own = await http.get(`/grades/child/${OWN}`).set('Authorization', PARENT).expect(200);
    expect(own.body).toHaveLength(1);
    const other = await http.get(`/grades/child/${OTHER}`).set('Authorization', PARENT).expect(403);
    expect(other.body).toEqual({ statusCode: 403, message: 'You can only see your own children' });
  });

  it('shows nothing when children-service is down', async () => {
    const down = await createTestApp();
    await request(down.app.getHttpServer()).get(`/grades/child/${OWN}`).set('Authorization', PARENT).expect(503);
    await down.app.close();
  });

  it('only staff may add, list all or delete; nobody without a token', async () => {
    const path = `/grades/${OWN}`;
    await http.post('/grades').set('Authorization', PARENT).send(grade).expect(403);
    await http.get('/grades').set('Authorization', PARENT).expect(403);
    await http.delete(path).set('Authorization', PARENT).expect(403);
    await http.post('/grades').send(grade).expect(401);
    await http.get('/grades').expect(401);
    await http.get(`/grades/child/${OWN}`).expect(401);
    await http.delete(path).expect(401);
    expect(seen).toHaveLength(0);
  });

  it('staff list and delete grades', async () => {
    const { body } = await http.post('/grades').set('Authorization', TEACHER).send(grade);
    expect((await http.get('/grades').set('Authorization', TEACHER)).body).toHaveLength(1);
    await http.delete(`/grades/${body._id}`).set('Authorization', TEACHER).expect(200);
    await http.delete(`/grades/${body._id}`).set('Authorization', TEACHER).expect(404);
  });

  it.each([
    ['an unknown grade', { grade: 'A+' }],
    ['a bad child id', { childId: 'layla' }],
    ['an empty subject', { subject: ' ' }],
  ])('refuses %s with 400 before asking children-service', async (_name, change) => {
    await http.post('/grades').set('Authorization', TEACHER).send({ ...grade, ...change }).expect(400);
    expect(seen).toHaveLength(0);
  });
});
