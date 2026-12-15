import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { ActivitiesService } from '../src/activities/activities.service.js';
import { bearer, createTestApp } from './helpers/create-test-app.js';

const TEACHER = bearer('teacher');
const painting = { classroom: 'Butterflies', title: 'Finger painting', durationMinutes: 20 };

describe('activities-service (e2e)', () => {
  let app: INestApplication<App>;
  let model: Awaited<ReturnType<typeof createTestApp>>['model'];
  let connection: Awaited<ReturnType<typeof createTestApp>>['connection'];
  let http: ReturnType<typeof request.agent>;

  beforeEach(async () => {
    ({ app, model, connection } = await createTestApp());
    http = request.agent(app.getHttpServer()).set('Authorization', TEACHER);
  });
  afterEach(() => app.close());

  const board = async (classroom = 'Butterflies') =>
    (await http.get(`/activities/board/${encodeURIComponent(classroom)}`).expect(200)).body;

  describe('who may call it', () => {
    it.each([
      ['post', '/activities'],
      ['get', '/activities'],
      ['get', '/activities/board/Butterflies'],
      ['patch', '/activities/665f1c2e9b1e8a0012345678/end'],
      ['delete', '/activities/665f1c2e9b1e8a0012345678'],
    ] as const)('%s %s: 401 without a token, 403 for a parent', async (method, path) => {
      const server = app.getHttpServer();
      await request(server)[method](path).expect(401);
      await request(server)[method](path).set('Authorization', bearer('parent')).expect(403);
    });
  });

  it('starting an activity puts it on the board of that class only', async () => {
    const { body } = await http.post('/activities').send(painting).expect(201);
    expect(body).toMatchObject({ ...painting, teacherId: 'teacher-1', teacherName: 'Test teacher' });
    expect(Date.parse(body.endsAt) - Date.parse(body.startedAt)).toBe(20 * 60_000);

    const live = await board();
    expect(live.current._id).toBe(body._id);
    expect(Math.abs(Date.parse(live.serverTime) - Date.now())).toBeLessThan(5000);
    expect((await board('Bees')).current).toBeNull();
  });

  it('a class has one live activity: starting another ends the first, other classes go on', async () => {
    const first = (await http.post('/activities').send(painting)).body;
    const bees = (await http.post('/activities').send({ ...painting, classroom: 'Bees' })).body;
    const second = (await http.post('/activities').send({ ...painting, title: 'Story time' })).body;

    expect((await board()).current._id).toBe(second._id);
    expect((await board('Bees')).current._id).toBe(bees._id);
    const old = model.docs.find((d) => d._id === first._id)!;
    expect(old.endsAt.getTime()).toBeLessThanOrEqual(Date.now());
  });

  it('leaves the board by itself when the time is up', async () => {
    const { body } = await http.post('/activities').send(painting);
    model.docs.find((d) => d._id === body._id)!.endsAt = new Date(Date.now() - 1);
    expect((await board()).current).toBeNull();
  });

  it('ending takes it off the board; ending it again does not move the end time', async () => {
    const { body } = await http.post('/activities').send(painting);
    const ended = (await http.patch(`/activities/${body._id}/end`).expect(200)).body;
    expect((await board()).current).toBeNull();
    const again = (await http.patch(`/activities/${body._id}/end`).expect(200)).body;
    expect(again.endsAt).toBe(ended.endsAt);
  });

  describe('long polling: ?after=<version>', () => {
    // Asks and reports whether the answer has arrived yet.
    const wait = (after: string, classroom = 'Butterflies') => {
      const question = { answered: false, answer: Promise.resolve({} as any) };
      question.answer = http.get(`/activities/board/${classroom}`).query({ after }).then((res) => {
        question.answered = true;
        return res.body;
      });
      return question;
    };
    const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    it('answers at once when the browser has an old version', async () => {
      await http.post('/activities').send(painting);
      expect((await wait('none').answer).current.title).toBe('Finger painting');
    });

    it('waits, then answers the moment an activity starts, is ended or is deleted', async () => {
      let question = wait((await board()).version);
      await pause(100);
      expect(question.answered).toBe(false);
      const { body } = await http.post('/activities').send(painting);
      const started = await question.answer;
      expect(started.current._id).toBe(body._id);

      question = wait(started.version);
      await pause(100);
      expect(question.answered).toBe(false);
      await http.patch(`/activities/${body._id}/end`);
      expect((await question.answer).current).toBeNull();

      const other = (await http.post('/activities').send(painting)).body;
      question = wait((await board()).version);
      await pause(100);
      await http.delete(`/activities/${other._id}`);
      expect((await question.answer).current).toBeNull();
    });

    it('another class starting something does not wake it', async () => {
      app.get(ActivitiesService).holdMs = 400;
      const question = wait('none');
      await pause(50);
      await http.post('/activities').send({ ...painting, classroom: 'Bees' });
      await pause(100);
      expect(question.answered).toBe(false);
      expect((await question.answer).current).toBeNull();
    });

    it('answers when the time is up, without anybody touching it', async () => {
      const { body } = await http.post('/activities').send(painting);
      model.docs.find((d) => d._id === body._id)!.endsAt = new Date(Date.now() + 300);
      const { version } = await board();
      const asked = Date.now();
      const after = await wait(version).answer;
      // A timer may ring a moment early; the browser then simply asks again.
      expect(Date.now() - asked).toBeLessThan(2000);
      expect((after.version === version ? await wait(version).answer : after).current).toBeNull();
    });

    it('answers with the same version when nothing happens, and leaves no listener behind', async () => {
      const service = app.get(ActivitiesService);
      service.holdMs = 100;
      expect((await wait('none').answer).version).toBe('none');
      await pause(50);
      expect(service['changes'].eventNames()).toEqual([]);
    });

    it('stops waiting when the browser goes away', async () => {
      const service = app.get(ActivitiesService);
      const question = http.get('/activities/board/Butterflies').query({ after: 'none' });
      question.end(() => undefined);
      await pause(100);
      expect(service['changes'].eventNames()).toContain('class:Butterflies');
      question.abort();
      await pause(100);
      expect(service['changes'].eventNames()).toEqual([]);
    });
  });

  it('lists all activities or one class, and deletes one', async () => {
    const { body } = await http.post('/activities').send(painting);
    await http.post('/activities').send({ ...painting, classroom: 'Bees' });
    expect((await http.get('/activities')).body).toHaveLength(2);
    expect((await http.get('/activities?classroom=Bees')).body).toHaveLength(1);
    await http.delete(`/activities/${body._id}`).expect(200);
    await http.delete(`/activities/${body._id}`).expect(404);
    await http.patch(`/activities/${body._id}/end`).expect(404);
  });

  it.each([
    ['an empty title', { title: '   ' }],
    ['no classroom', { classroom: undefined }],
    ['0 minutes', { durationMinutes: 0 }],
    ['more than 3 hours', { durationMinutes: 181 }],
    ['half a minute', { durationMinutes: 1.5 }],
    ['minutes as text', { durationMinutes: 'soon' }],
    ['a title that is not text', { title: { $gt: '' } }],
  ])('refuses %s with 400 and saves nothing', async (_name, change) => {
    await http.post('/activities').send({ ...painting, ...change }).expect(400);
    expect(model.docs).toHaveLength(0);
  });

  it('cleans spaces and ignores fields the DTO does not have', async () => {
    const { body } = await http
      .post('/activities')
      .send({ ...painting, classroom: ' Butterflies ', teacherId: 'someone-else', endsAt: '2099-01-01' });
    expect(body.classroom).toBe('Butterflies');
    expect(body.teacherId).toBe('teacher-1');
    expect(Date.parse(body.endsAt)).toBeLessThan(Date.now() + 21 * 60_000);
  });

  it('a bad id is 400, and every answer carries a request id', async () => {
    const res = await http.delete('/activities/not-an-id').expect(400);
    expect(res.body).toEqual({ statusCode: 400, message: 'Invalid id: not-an-id' });
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('GET /health is open, and 503 when the database is gone', async () => {
    await request(app.getHttpServer()).get('/health').expect(200, { status: 'ok' });
    connection.readyState = 0;
    await request(app.getHttpServer()).get('/health').expect(503);
  });
});
