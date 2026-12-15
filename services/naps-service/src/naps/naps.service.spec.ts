import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../common/auth/jwt-auth.guard.js';
import { NapsService } from './naps.service.js';

const teacher: AuthUser = { sub: 't1', role: 'teacher', name: 'Miss Noor' };
const parent: AuthUser = { sub: 'p1', role: 'parent', name: 'Parent' };

function setup() {
  const exec = vi.fn().mockResolvedValue([]);
  const sort = vi.fn(() => ({ exec }));
  const findOneExec = vi.fn().mockResolvedValue(null);
  const model = {
    create: vi.fn(async (d: object) => d),
    find: vi.fn(() => ({ sort, exec })),
    findOne: vi.fn(() => ({ exec: findOneExec })),
    findOneAndUpdate: vi.fn(() => ({ exec: vi.fn().mockResolvedValue(null) })),
  };
  const children = { requireChild: vi.fn().mockResolvedValue({ _id: 'c1' }) };
  return { service: new NapsService(model as never, children as never), model, children, exec, findOneExec };
}

describe('NapsService', () => {
  it('starts a nap after children-service knows the child', async () => {
    const { service, children, model } = setup();
    await service.start({ childId: 'c1' }, teacher, 'Bearer x');
    expect(children.requireChild).toHaveBeenCalledWith('c1', 'Bearer x');
    expect(model.create).toHaveBeenCalledWith(
      expect.objectContaining({ endedAt: null, recordedBy: 'Miss Noor', startedAt: expect.any(Date) }),
    );
  });

  it('refuses a second nap while the child is still asleep', async () => {
    const { service, findOneExec, model } = setup();
    findOneExec.mockResolvedValue({ _id: 'n1' });
    await expect(service.start({ childId: 'c1' }, teacher)).rejects.toThrow(BadRequestException);
    expect(model.create).not.toHaveBeenCalled();
  });

  it('ends a nap and saves how it went', async () => {
    const { service, findOneExec } = setup();
    const nap = { startedAt: new Date('2026-12-14T10:00:00Z'), endedAt: null, quality: null, notes: '', save: vi.fn(async function (this: object) { return this; }) };
    findOneExec.mockResolvedValue(nap);
    const ended = await service.end('665f1c2e9b1e8a0012345678', { endedAt: new Date('2026-12-14T11:00:00Z'), quality: 'restful' });
    expect(ended).toMatchObject({ quality: 'restful' });
    expect(nap.endedAt).toEqual(new Date('2026-12-14T11:00:00Z'));
  });

  it('refuses to end a nap twice, before it starts, or when it is unknown', async () => {
    const { service, findOneExec } = setup();
    await expect(service.end('x', {})).rejects.toThrow(NotFoundException);
    findOneExec.mockResolvedValue({ startedAt: new Date(), endedAt: new Date() });
    await expect(service.end('x', {})).rejects.toThrow(BadRequestException);
    findOneExec.mockResolvedValue({ startedAt: new Date('2026-12-14T10:00:00Z'), endedAt: null });
    await expect(service.end('x', { endedAt: new Date('2026-12-14T09:00:00Z') })).rejects.toThrow(BadRequestException);
  });

  it('asks children-service for a parent, and passes its 403 on', async () => {
    const { service, children, model } = setup();
    children.requireChild.mockRejectedValue(new ForbiddenException());
    await expect(service.findByChild('c1', parent, 'Bearer p')).rejects.toThrow(ForbiddenException);
    expect(model.find).not.toHaveBeenCalled();
  });

  it('filters a child\'s naps by since', async () => {
    const { service, model } = setup();
    const since = new Date('2026-12-14T08:00:00Z');
    await service.findByChild('c1', teacher, 'Bearer t', undefined, since);
    expect(model.find).toHaveBeenCalledWith({ childId: 'c1', updatedAt: { $gt: since } });
  });

  it('filters by sleeping or finished for the list and for a child', async () => {
    const { service, model } = setup();
    await service.findAll(undefined, 'sleeping');
    expect(model.find).toHaveBeenLastCalledWith({ deletedAt: null, endedAt: null });
    await service.findByChild('c1', teacher, 'Bearer t', undefined, undefined, 'finished');
    expect(model.find).toHaveBeenLastCalledWith({ childId: 'c1', deletedAt: null, endedAt: { $ne: null } });
  });

  it('deleting only sets deletedAt, so the parent\'s page can still hear about it with ?since', async () => {
    const { service, model } = setup();
    model.findOneAndUpdate.mockReturnValueOnce({ exec: vi.fn().mockResolvedValue({ _id: 'n1', deletedAt: new Date() }) });
    await service.remove('665f1c2e9b1e8a0012345678');
    expect(model.findOneAndUpdate).toHaveBeenCalledWith({ _id: '665f1c2e9b1e8a0012345678', deletedAt: null }, { deletedAt: expect.any(Date) }, { returnDocument: 'after' });
    await service.findByChild('c1', teacher, 'Bearer t');
    expect(model.find).toHaveBeenLastCalledWith({ childId: 'c1', deletedAt: null });
  });

  it('a deleted nap does not count as "already asleep"', async () => {
    const { service, model } = setup();
    await service.start({ childId: 'c1' }, teacher);
    expect(model.findOne).toHaveBeenCalledWith({ childId: 'c1', endedAt: null, deletedAt: null });
  });

  it('counts who is sleeping now', async () => {
    const { service, exec } = setup();
    exec.mockResolvedValue([{ endedAt: null }, { endedAt: new Date() }, { endedAt: null }]);
    expect(await service.summary(new Date(2026, 11, 14, 10))).toMatchObject({
      date: '2026-12-14',
      sleepingNow: 2,
      napsToday: 3,
    });
  });
});
