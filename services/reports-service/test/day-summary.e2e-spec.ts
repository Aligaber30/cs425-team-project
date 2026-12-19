import request from 'supertest';
import { cairoDay, daysBefore } from '../src/reports/day.js';
import { bearer, createTestApp, TEST_JWT_SECRET } from './helpers/create-test-app.js';
import { startFakeTeamServices, type FakeChild, type FakeMeal, type FakeNap } from './helpers/fake-team-services.js';

// Meals and naps from Ali's meals-service and naps-service, shown next to the daily report.
const OMAR: FakeChild = { _id: 'aaaaaaaaaaaaaaaaaaaaaaa1', name: 'Omar', classroom: 'Butterflies', parentId: 'parent-1' };
const LAILA: FakeChild = { _id: 'aaaaaaaaaaaaaaaaaaaaaaa2', name: 'Laila', classroom: 'Butterflies', parentId: 'parent-2' };
const today = cairoDay(new Date());
const yesterday = daysBefore(today, 1);
// 08:00, 12:00 and 13:00 UTC are 10:00, 14:00 and 15:00 in Cairo: safely inside the same day.
const at = (day: string, utcTime: string) => `${day}T${utcTime}:00.000Z`;

const MEALS: FakeMeal[] = [
  { childId: OMAR._id, mealType: 'lunch', food: 'Rice and chicken', amount: 'most', eatenAt: at(today, '10:00') },
  { childId: OMAR._id, mealType: 'breakfast', food: 'Eggs', amount: 'all', eatenAt: at(today, '06:00') },
  { childId: OMAR._id, mealType: 'snack', food: 'Deleted apple', amount: 'all', eatenAt: at(today, '11:00'), deletedAt: at(today, '11:05') },
  { childId: OMAR._id, mealType: 'lunch', food: 'Pasta', amount: 'some', eatenAt: at(yesterday, '10:00') },
  { childId: LAILA._id, mealType: 'lunch', food: 'Soup', amount: 'all', eatenAt: at(today, '10:00') },
];
const NAPS: FakeNap[] = [
  { childId: OMAR._id, startedAt: at(today, '11:00'), endedAt: at(today, '12:20'), quality: 'restful' },
  { childId: OMAR._id, startedAt: at(today, '13:00'), endedAt: null, quality: null }, // still asleep
  { childId: LAILA._id, startedAt: at(today, '11:00'), endedAt: at(today, '11:30'), quality: 'short' },
];

const teacher = bearer('teacher', 'teacher-1', 'Ms Soha');
const parent = bearer('parent', 'parent-1', 'Salma');

describe('meals and naps in the daily report (Ali\'s services)', () => {
  let services: Awaited<ReturnType<typeof startFakeTeamServices>>;
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  const http = () => request(ctx.app.getHttpServer());
  const careCalls = () => services.requests.filter((r) => /^\/(meals|naps)/.test(r.path));

  beforeEach(async () => {
    services = await startFakeTeamServices(TEST_JWT_SECRET, [OMAR, LAILA], { 'teacher-1': 'Butterflies' }, { meals: MEALS, naps: NAPS });
    ctx = await createTestApp({ servicesUrl: services.url });
    for (const day of [today, yesterday]) {
      await http().put(`/reports/child/${OMAR._id}/${day}`).set('Authorization', teacher).send({ mood: 'happy', note: 'Fine.' }).expect(200);
    }
    services.requests.length = 0;
  });
  afterEach(async () => {
    await ctx.app.close();
    await services.close();
  });

  it("the teacher's class view shows each child's meals and naps of that day", async () => {
    const res = await http().get('/reports/classroom').set('Authorization', teacher).expect(200);
    const [laila, omar] = res.body.children;
    expect(omar.mealsAndNaps).toEqual({
      meals: [
        { mealType: 'breakfast', food: 'Eggs', amount: 'all', eatenAt: at(today, '06:00') },
        { mealType: 'lunch', food: 'Rice and chicken', amount: 'most', eatenAt: at(today, '10:00') },
      ],
      naps: [
        { startedAt: at(today, '11:00'), endedAt: at(today, '12:20'), minutes: 80, quality: 'restful' },
        { startedAt: at(today, '13:00'), endedAt: null, minutes: null, quality: null },
      ],
      sleptMinutes: 80,
    });
    expect(laila.mealsAndNaps).toMatchObject({ meals: [{ food: 'Soup' }], sleptMinutes: 30 });
  });

  it('asks each service once for the whole class, with the teacher\'s own token', async () => {
    await http().get('/reports/classroom').set('Authorization', teacher).expect(200);
    expect(careCalls().map((r) => r.path).sort()).toEqual([`/meals?date=${today}`, `/naps?date=${today}`]);
    expect(careCalls().every((r) => r.authorization === teacher)).toBe(true);
  });

  it('the family view shows the meals and naps of each report\'s own day', async () => {
    const res = await http().get('/reports/my-children').set('Authorization', parent).expect(200);
    const [todayReport, yesterdayReport] = res.body[0].reports;
    expect(todayReport.day).toBe(today);
    expect(todayReport.mealsAndNaps.meals.map((m: { food: string }) => m.food)).toEqual(['Eggs', 'Rice and chicken']);
    expect(todayReport.mealsAndNaps.sleptMinutes).toBe(80);
    expect(yesterdayReport.mealsAndNaps).toEqual({
      meals: [{ mealType: 'lunch', food: 'Pasta', amount: 'some', eatenAt: at(yesterday, '10:00') }],
      naps: [],
      sleptMinutes: 0,
    });
    // Only this family's child is asked for, with the parent's token, and nothing of Laila's shows.
    expect(careCalls().map((r) => r.path).sort()).toEqual([`/meals/child/${OMAR._id}`, `/naps/child/${OMAR._id}`]);
    expect(careCalls().every((r) => r.authorization === parent)).toBe(true);
    expect(JSON.stringify(res.body)).not.toContain('Soup');
  });

  it('a deleted meal is never shown, and a nap still going on is not counted as sleep yet', async () => {
    const res = await http().get('/reports/classroom').set('Authorization', teacher).expect(200);
    expect(JSON.stringify(res.body)).not.toContain('Deleted apple');
    expect(res.body.children[1].mealsAndNaps.sleptMinutes).toBe(80);
  });

  it('when meals-service breaks, the report still opens: only the meals are missing', async () => {
    services.state.mealsFailWith = 500;
    const res = await http().get('/reports/classroom').set('Authorization', teacher).expect(200);
    const omar = res.body.children[1];
    expect(omar.report).toMatchObject({ mood: 'happy' });
    expect(omar.mealsAndNaps.meals).toBeNull();
    expect(omar.mealsAndNaps.sleptMinutes).toBe(80);

    services.state.mealsFailWith = 0;
    services.state.napsFailWith = 503;
    const family = await http().get('/reports/my-children').set('Authorization', parent).expect(200);
    expect(family.body[0].reports[0].mealsAndNaps).toMatchObject({ naps: null, sleptMinutes: null });
    expect(family.body[0].reports[0].mealsAndNaps.meals).toHaveLength(2);
  });

  it('when Ali\'s services are not reachable at all, the reports still open quickly', async () => {
    await ctx.app.close();
    ctx = await createTestApp({ servicesUrl: services.url, careUrl: 'http://127.0.0.1:9' });
    for (const day of [today, yesterday]) {
      await http().put(`/reports/child/${OMAR._id}/${day}`).set('Authorization', teacher).send({ mood: 'calm', note: 'Fine.' }).expect(200);
    }
    const started = Date.now();
    const res = await http().get('/reports/my-children').set('Authorization', parent).expect(200);
    expect(Date.now() - started).toBeLessThan(1500);
    expect(res.body[0].reports).toHaveLength(2);
    expect(res.body[0].reports[0].mealsAndNaps).toEqual({ meals: null, naps: null, sleptMinutes: null });
  });

  it('children-service still fails closed: without it nothing is shown', async () => {
    services.state.failWith = 503;
    await http().get('/reports/my-children').set('Authorization', parent).expect(502);
  });
});
