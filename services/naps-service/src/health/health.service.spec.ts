import { ServiceUnavailableException } from '@nestjs/common';
import type { Connection } from 'mongoose';
import { HealthService } from './health.service.js';

function connectionWith(readyState: number, ping?: () => Promise<unknown>) {
  return {
    readyState,
    db: ping ? { admin: () => ({ ping }) } : undefined,
  } as unknown as Connection;
}

describe('HealthService', () => {
  afterEach(() => vi.useRealTimers());

  it('answers { status: "ok" } when MongoDB answers the ping', async () => {
    const ping = vi.fn().mockResolvedValue({ ok: 1 });
    await expect(new HealthService(connectionWith(1, ping)).check()).resolves.toEqual({
      status: 'ok',
    });
    expect(ping).toHaveBeenCalledOnce();
  });

  it.each([
    [0, 'disconnected'],
    [2, 'connecting'],
    [3, 'disconnecting'],
  ])('answers 503 when the connection is %i (%s)', async (state) => {
    await expect(
      new HealthService(connectionWith(state, vi.fn())).check(),
    ).rejects.toThrow(new ServiceUnavailableException('Database is not connected'));
  });

  it('answers 503 when the ping fails', async () => {
    const ping = vi.fn().mockRejectedValue(new Error('network'));
    await expect(new HealthService(connectionWith(1, ping)).check()).rejects.toThrow(
      new ServiceUnavailableException('Database did not answer'),
    );
  });

  it('answers 503 when the ping takes longer than 2 seconds', async () => {
    vi.useFakeTimers();
    const ping = () => new Promise(() => undefined); // never answers
    const result = new HealthService(connectionWith(1, ping)).check();
    const assertion = expect(result).rejects.toThrow(ServiceUnavailableException);
    await vi.advanceTimersByTimeAsync(2000);
    await assertion;
  });
});
