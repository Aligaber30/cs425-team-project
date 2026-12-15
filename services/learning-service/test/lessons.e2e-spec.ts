import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { addDays, cairoDay } from '../src/lessons/lessons.service.js';
import { bearer, createTestApp } from './helpers/create-test-app.js';

const today = cairoDay(new Date());
const lesson = { classroom: 'Butterflies', day: today, subject: 'Numbers', title: 'Counting to ten' };

describe('days', () => {
  it('uses the day in Cairo, not in UTC', () => {
    expect(cairoDay(new Date('2026-12-15T22:30:00Z'))).toBe('2026-12-16');
  });
  it('crosses a year', () => {
    expect(addDays('2026-12-29', 6)).toBe('2027-01-04');
  });
});

describe('lessons (e2e)', () => {
  let app: INestApplication<App>;
  let lessons: Awaited<ReturnType<typeof createTestApp>>['lessons'];
  let http: ReturnType<typeof request.agent>;

  beforeEach(async () => {
    ({ app, lessons } = await createTestApp());
    http = request.agent(app.getHttpServer()).set('Authorization', bearer('teacher'));
  });
  afterEach(() => app.close());

  it.each([
    ['post', '/lessons'],
    ['get', '/lessons'],
    ['patch', '/lessons/665f1c2e9b1e8a0012345678'],
    ['delete', '/lessons/665f1c2e9b1e8a0012345678'],
  ] as const)('%s %s: 401 without a token, 403 for a parent', async (method, path) => {
    const server = app.getHttpServer();
    await request(server)[method](path).expect(401);
    await request(server)[method](path).set('Authorization', bearer('parent')).expect(403);
  });

  it('a teacher adds, changes, lists and deletes a lesson', async () => {
    const { body } = await http.post('/lessons').send(lesson).expect(201);
    expect(body).toMatchObject({ ...lesson, teacherName: 'Test teacher' });
    const changed = await http.patch(`/lessons/${body._id}`).send({ title: 'Counting to 20' }).expect(200);
    expect(changed.body).toMatchObject({ ...lesson, title: 'Counting to 20' });
    expect((await http.get('/lessons')).body).toHaveLength(1);
    await http.delete(`/lessons/${body._id}`).expect(200);
    await http.patch(`/lessons/${body._id}`).send({ title: 'x' }).expect(404);
    await http.delete(`/lessons/${body._id}`).expect(404);
  });

  it.each([
    ['a day that does not exist', { day: '2026-02-30' }],
    ['a day with a time', { day: '2026-12-16T10:00:00Z' }],
    ['an empty title', { title: ' ' }],
    ['no subject', { subject: undefined }],
  ])('refuses %s with 400', async (_name, change) => {
    await http.post('/lessons').send({ ...lesson, ...change }).expect(400);
    expect(lessons.docs).toHaveLength(0);
  });

  it('the public plan needs no login, covers 7 days and holds no ids', async () => {
    for (const day of [addDays(today, -1), addDays(today, 6), today, addDays(today, 7)]) {
      await http.post('/lessons').send({ ...lesson, day }).expect(201);
    }
    const { body } = await request(app.getHttpServer()).get('/lessons/plan').expect(200);
    expect(body).toMatchObject({ from: today, to: addDays(today, 6) });
    expect(body.lessons.map((l: { day: string }) => l.day)).toEqual([today, addDays(today, 6)]);
    expect(JSON.stringify(body)).not.toMatch(/_id|teacherId/);
  });
});
