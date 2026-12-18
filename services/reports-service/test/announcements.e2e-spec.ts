import request from 'supertest';
import { bearer, createTestApp } from './helpers/create-test-app.js';

const holiday = { title: 'Closed on 6 January', body: 'The nursery is closed for the holiday. See you on the 7th!' };
const MISSING_ID = 'cccccccccccccccccccccccc';

describe('announcements', () => {
  let ctx: Awaited<ReturnType<typeof createTestApp>>;
  const http = () => request(ctx.app.getHttpServer());
  const admin = bearer('admin', 'admin-1', 'Ms Admin');
  const publish = (body: object = holiday, auth = admin) =>
    http().post('/announcements').set('Authorization', auth).send(body);

  beforeEach(async () => {
    ctx = await createTestApp();
  });
  afterEach(async () => {
    await ctx.app.close();
  });

  it('an admin publishes one, and anyone can read it without logging in', async () => {
    const created = await publish().expect(201);
    expect(created.body).toMatchObject({ ...holiday, pinned: false, authorId: 'admin-1', authorName: 'Ms Admin' });

    const list = await http().get('/announcements').expect(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0]).toMatchObject(holiday);
    const one = await http().get(`/announcements/${created.body._id}`).expect(200);
    expect(one.body.title).toBe(holiday.title);
  });

  it('lists pinned ones first, then the newest, and ?limit cuts the list (1 to 50)', async () => {
    await publish({ title: 'Oldest', body: 'One' }).expect(201);
    await publish({ title: 'Pinned', body: 'Two', pinned: true }).expect(201);
    await publish({ title: 'Newest', body: 'Three' }).expect(201);

    const all = await http().get('/announcements').expect(200);
    expect(all.body.map((a: { title: string }) => a.title)).toEqual(['Pinned', 'Newest', 'Oldest']);
    const two = await http().get('/announcements?limit=2').expect(200);
    expect(two.body.map((a: { title: string }) => a.title)).toEqual(['Pinned', 'Newest']);
    for (const limit of ['0', '51', 'all']) await http().get(`/announcements?limit=${limit}`).expect(400);
  });

  it('only an admin may write, change or delete (401 without a token, 403 for other roles)', async () => {
    const created = await publish().expect(201);
    const id = created.body._id as string;

    await http().post('/announcements').send(holiday).expect(401);
    await http().patch(`/announcements/${id}`).send({ pinned: true }).expect(401);
    await http().delete(`/announcements/${id}`).expect(401);
    for (const role of ['parent', 'teacher'] as const) {
      const auth = bearer(role);
      await publish(holiday, auth).expect(403);
      await http().patch(`/announcements/${id}`).set('Authorization', auth).send({ pinned: true }).expect(403);
      await http().delete(`/announcements/${id}`).set('Authorization', auth).expect(403);
    }
    expect(ctx.announcements.docs).toHaveLength(1);
    expect(ctx.announcements.docs[0].pinned).toBe(false);
  });

  it('refuses a title or text that breaks the rules', async () => {
    const short = await publish({ ...holiday, title: '  Hi  ' }).expect(400);
    expect(String(short.body.message)).toContain('The title must be at least 3 characters');
    const empty = await publish({ ...holiday, body: '   ' }).expect(400);
    expect(String(empty.body.message)).toContain('Please write the announcement');
    await publish({ ...holiday, title: 'x'.repeat(121) }).expect(400);
    await publish({ ...holiday, body: 'x'.repeat(2001) }).expect(400);
    await publish({ ...holiday, pinned: 'yes' }).expect(400);
    expect(ctx.announcements.docs).toHaveLength(0);

    // The author is always the admin of the token: an authorId in the body is dropped.
    const forged = await publish({ ...holiday, authorId: 'someone-else' }).expect(201);
    expect(forged.body.authorId).toBe('admin-1');
  });

  it('PATCH changes only the fields sent, with the same rules', async () => {
    const created = await publish().expect(201);
    const id = created.body._id as string;
    const patch = (body: object) => http().patch(`/announcements/${id}`).set('Authorization', admin).send(body);

    const pinned = await patch({ pinned: true }).expect(200);
    expect(pinned.body).toMatchObject({ ...holiday, pinned: true });
    const renamed = await patch({ title: '  Closed on 6 and 7 January ' }).expect(200);
    expect(renamed.body).toMatchObject({ title: 'Closed on 6 and 7 January', body: holiday.body, pinned: true });

    await patch({ title: 'Hi' }).expect(400);
    const nothing = await patch({}).expect(400);
    expect(nothing.body).toEqual({ statusCode: 400, message: 'Nothing to change: send a title, body or pinned' });
  });

  it('answers 404 for an unknown announcement and 400 for a bad id', async () => {
    const missing = await http().get(`/announcements/${MISSING_ID}`).expect(404);
    expect(missing.body).toEqual({ statusCode: 404, message: 'Announcement not found' });
    await http().patch(`/announcements/${MISSING_ID}`).set('Authorization', admin).send({ pinned: true }).expect(404);
    await http().delete(`/announcements/${MISSING_ID}`).set('Authorization', admin).expect(404);
    await http().get('/announcements/not-an-id').expect(400);
  });

  it('an admin deletes one, and it is gone from the public list', async () => {
    const created = await publish().expect(201);
    await http().delete(`/announcements/${created.body._id}`).set('Authorization', admin).expect(200);
    const list = await http().get('/announcements').expect(200);
    expect(list.body).toEqual([]);
  });
});
