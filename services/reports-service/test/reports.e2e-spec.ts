import request from 'supertest';
import { cairoDay, daysBefore } from '../src/reports/day.js';
import { bearer, createTestApp, TEST_JWT_SECRET } from './helpers/create-test-app.js';
import { startFakeTeamServices, type FakeChild } from './helpers/fake-team-services.js';

// Two classes, two families. teacher-1 teaches Butterflies, teacher-2 Bees, teacher-3 has no class yet.
const OMAR: FakeChild = { _id: 'aaaaaaaaaaaaaaaaaaaaaaa1', name: 'Omar', classroom: 'Butterflies', parentId: 'parent-1' };
const LAILA: FakeChild = { _id: 'aaaaaaaaaaaaaaaaaaaaaaa2', name: 'Laila', classroom: 'Butterflies', parentId: 'parent-2' };
const YOUSSEF: FakeChild = { _id: 'aaaaaaaaaaaaaaaaaaaaaaa3', name: 'Youssef', classroom: 'Bees', parentId: 'parent-1' };
const UNKNOWN_CHILD = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const CLASSROOMS = { 'teacher-1': 'Butterflies', 'teacher-2': 'Bees' };

const today = cairoDay(new Date());
const yesterday = daysBefore(today, 1);
const report = { mood: 'happy', note: 'Painted a big sun and ate all his lunch.', needs: 'More wipes please' };

describe('daily reports', () => {
  let services: Awaited<ReturnType<typeof startFakeTeamServices>>;
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  const http = () => request(ctx.app.getHttpServer());
  const teacher = bearer('teacher', 'teacher-1', 'Ms Soha');
  const write = (childId: string, day: string, body: object = report, auth = teacher) =>
    http().put(`/reports/child/${childId}/${day}`).set('Authorization', auth).send(body);

  beforeAll(async () => {
    services = await startFakeTeamServices(TEST_JWT_SECRET, [OMAR, LAILA, YOUSSEF], CLASSROOMS);
  });
  afterAll(async () => {
    await services.close();
  });
  beforeEach(async () => {
    services.state.failWith = 0;
    services.requests.length = 0;
    ctx = await createTestApp({ servicesUrl: services.url });
  });
  afterEach(async () => {
    await ctx.app.close();
  });

  describe('writing a report', () => {
    it('a teacher writes the report of a child in their class', async () => {
      const res = await write(OMAR._id, today).expect(200);
      expect(res.body).toMatchObject({
        childId: OMAR._id,
        day: today,
        childName: 'Omar',
        classroom: 'Butterflies',
        ...report,
        teacherId: 'teacher-1',
        teacherName: 'Ms Soha',
      });
      // The caller's own token is passed on to children-service and users-service.
      expect(services.requests.map((r) => r.path)).toEqual([`/children/${OMAR._id}`, '/users/teacher-1']);
      expect(services.requests.every((r) => r.authorization === teacher)).toBe(true);
    });

    it('writing the same child and day again updates the one report instead of adding another', async () => {
      await write(OMAR._id, today).expect(200);
      const res = await write(OMAR._id, today, { mood: 'tired', note: 'Slept badly, quiet day.' }).expect(200);
      expect(res.body).toMatchObject({ mood: 'tired', note: 'Slept badly, quiet day.', needs: '' });
      expect(ctx.reports.docs).toHaveLength(1);
      await write(OMAR._id, yesterday).expect(200);
      expect(ctx.reports.docs).toHaveLength(2);
    });

    it('needs a login token (401) and the teacher role (403)', async () => {
      await http().put(`/reports/child/${OMAR._id}/${today}`).send(report).expect(401);
      for (const role of ['parent', 'admin'] as const) {
        const res = await write(OMAR._id, today, report, bearer(role)).expect(403);
        expect(res.body.statusCode).toBe(403);
      }
      expect(ctx.reports.docs).toHaveLength(0);
    });

    it('a teacher cannot write for a child of another class, or with no class at all', async () => {
      const other = await write(YOUSSEF._id, today).expect(403);
      expect(other.body).toEqual({ statusCode: 403, message: 'This child is not in your class' });
      const none = await write(OMAR._id, today, report, bearer('teacher', 'teacher-3')).expect(403);
      expect(none.body.message).toBe('You have no class yet. Please ask the admin to give you one.');
      expect(ctx.reports.docs).toHaveLength(0);
    });

    it('refuses a day that is not a real date, or one that has not happened yet', async () => {
      for (const day of ['18-12-2026', '2026-02-30', '2026-13-01', 'today']) {
        const res = await write(OMAR._id, day).expect(400);
        expect(res.body.message).toMatch(/^Invalid day/);
      }
      const future = await write(OMAR._id, daysBefore(today, -5)).expect(400);
      expect(future.body.message).toBe('A report cannot be about a day that has not happened yet');
    });

    it('refuses a bad child id, an unknown child, and a body that breaks the rules', async () => {
      await write('not-an-id', today).expect(400);
      const unknown = await write(UNKNOWN_CHILD, today).expect(404);
      expect(unknown.body.statusCode).toBe(404);

      const mood = await write(OMAR._id, today, { ...report, mood: 'hungry' }).expect(400);
      expect(String(mood.body.message)).toContain('mood must be one of');
      const note = await write(OMAR._id, today, { ...report, note: '   ' }).expect(400);
      expect(String(note.body.message)).toContain('Please write how the day went');
      await write(OMAR._id, today, { ...report, note: 'x'.repeat(1001) }).expect(400);
      await write(OMAR._id, today, { ...report, needs: 'x'.repeat(301) }).expect(400);
      expect(ctx.reports.docs).toHaveLength(0);

      // A field that is not in the form is dropped: the writer is always the teacher of the token.
      const forged = await write(OMAR._id, today, { ...report, teacherId: 'someone-else' }).expect(200);
      expect(forged.body.teacherId).toBe('teacher-1');
    });
  });

  describe('reading reports', () => {
    it("a teacher sees their whole class for a day, with null for children who have no report yet", async () => {
      await write(OMAR._id, today).expect(200);
      const res = await http().get('/reports/classroom').set('Authorization', teacher).expect(200);
      expect(res.body.classroom).toBe('Butterflies');
      expect(res.body.day).toBe(today);
      expect(res.body.children.map((c: { childName: string }) => c.childName)).toEqual(['Laila', 'Omar']);
      expect(res.body.children[0].report).toBeNull();
      expect(res.body.children[1].report).toMatchObject({ mood: 'happy' });

      const before = await http().get(`/reports/classroom?day=${yesterday}`).set('Authorization', teacher).expect(200);
      expect(before.body.children.every((c: { report: unknown }) => c.report === null)).toBe(true);
    });

    it("a teacher always gets their own class, even when asking for another one", async () => {
      const res = await http().get('/reports/classroom?classroom=Bees').set('Authorization', teacher).expect(200);
      expect(res.body.classroom).toBe('Butterflies');
    });

    it('an admin must choose the class, and a parent may not see a class at all', async () => {
      const admin = bearer('admin');
      const missing = await http().get('/reports/classroom').set('Authorization', admin).expect(400);
      expect(missing.body).toEqual({ statusCode: 400, message: 'Please choose a class (?classroom=)' });
      const bees = await http().get('/reports/classroom?classroom=Bees').set('Authorization', admin).expect(200);
      expect(bees.body.children.map((c: { childName: string }) => c.childName)).toEqual(['Youssef']);
      await http().get('/reports/classroom').set('Authorization', bearer('parent', 'parent-1')).expect(403);
      await http().get('/reports/classroom?day=2026-13-01').set('Authorization', admin).expect(400);
    });

    it('a parent sees only their own children, newest day first', async () => {
      await write(OMAR._id, yesterday).expect(200);
      await write(OMAR._id, today, { mood: 'calm', note: 'A calm day.' }).expect(200);
      await write(LAILA._id, today).expect(200);
      await write(YOUSSEF._id, today, report, bearer('teacher', 'teacher-2')).expect(200);

      const res = await http().get('/reports/my-children').set('Authorization', bearer('parent', 'parent-1')).expect(200);
      expect(res.body.map((c: { childName: string }) => c.childName)).toEqual(['Omar', 'Youssef']);
      expect(res.body[0].reports.map((r: { day: string }) => r.day)).toEqual([today, yesterday]);
      expect(res.body[1].reports).toHaveLength(1);
      expect(JSON.stringify(res.body)).not.toContain('Laila');
    });

    it('?days limits how far back the reports go, between 1 and 60', async () => {
      await write(OMAR._id, yesterday).expect(200);
      await write(OMAR._id, today).expect(200);
      const parent = bearer('parent', 'parent-1');
      const one = await http().get(`/reports/child/${OMAR._id}?days=1`).set('Authorization', parent).expect(200);
      expect(one.body.reports.map((r: { day: string }) => r.day)).toEqual([today]);
      const two = await http().get(`/reports/child/${OMAR._id}?days=2`).set('Authorization', parent).expect(200);
      expect(two.body.reports).toHaveLength(2);
      for (const days of ['0', '61', 'many']) {
        await http().get(`/reports/my-children?days=${days}`).set('Authorization', parent).expect(400);
      }
    });

    it("nobody reads a child that is not theirs: another family's child, or another class", async () => {
      await write(LAILA._id, today).expect(200);
      const parent = await http().get(`/reports/child/${LAILA._id}`).set('Authorization', bearer('parent', 'parent-1'));
      expect(parent.status).toBe(403);
      const bees = await http().get(`/reports/child/${LAILA._id}`).set('Authorization', bearer('teacher', 'teacher-2'));
      expect(bees.body).toEqual({ statusCode: 403, message: 'This child is not in your class' });
      const admin = await http().get(`/reports/child/${LAILA._id}`).set('Authorization', bearer('admin')).expect(200);
      expect(admin.body).toMatchObject({ childName: 'Laila', classroom: 'Butterflies' });
      expect(admin.body.reports).toHaveLength(1);
    });
  });

  describe('deleting a report', () => {
    it('the class teacher or an admin may delete; a teacher of another class or a parent may not', async () => {
      const first = await write(OMAR._id, today).expect(200);
      const second = await write(OMAR._id, yesterday).expect(200);

      await http().delete(`/reports/${first.body._id}`).set('Authorization', bearer('teacher', 'teacher-2')).expect(403);
      await http().delete(`/reports/${first.body._id}`).set('Authorization', bearer('parent', 'parent-1')).expect(403);
      expect(ctx.reports.docs).toHaveLength(2);

      await http().delete(`/reports/${first.body._id}`).set('Authorization', teacher).expect(200);
      await http().delete(`/reports/${second.body._id}`).set('Authorization', bearer('admin')).expect(200);
      expect(ctx.reports.docs).toHaveLength(0);

      const gone = await http().delete(`/reports/${first.body._id}`).set('Authorization', teacher).expect(404);
      expect(gone.body).toEqual({ statusCode: 404, message: 'Report not found' });
    });
  });

  describe('when children-service breaks', () => {
    it('answers 502 when it answers with an error, and nothing is saved', async () => {
      services.state.failWith = 500;
      const res = await write(OMAR._id, today).expect(502);
      expect(res.body.statusCode).toBe(502);
      expect(ctx.reports.docs).toHaveLength(0);
    });

    it('answers 503 when it is not reachable at all', async () => {
      await ctx.app.close();
      ctx = await createTestApp();
      const res = await http().get('/reports/my-children').set('Authorization', bearer('parent', 'parent-1')).expect(503);
      expect(res.body.message).toMatch(/not reachable right now/);
    });
  });
});
