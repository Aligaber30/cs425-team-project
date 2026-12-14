import {
  CallHandler,
  ExecutionContext,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';
import { LoggingInterceptor } from './logging.interceptor.js';

function fakeContext(statusCode = 200) {
  const req = {
    method: 'GET',
    originalUrl: '/children/665f1c2e9b1e8a0012345678',
    headers: { 'x-request-id': 'req-123' },
  };
  return {
    switchToHttp: () => ({
      getRequest: () => req,
      getResponse: () => ({ statusCode }),
    }),
  } as unknown as ExecutionContext;
}

describe('LoggingInterceptor', () => {
  const interceptor = new LoggingInterceptor();
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    logSpy = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('logs method, path, status, time and request id on success', async () => {
    const next: CallHandler = { handle: () => of({ ok: true }) };
    await expect(
      lastValueFrom(interceptor.intercept(fakeContext(200), next)),
    ).resolves.toEqual({ ok: true });

    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(logSpy.mock.calls[0][0]).toMatch(
      /^GET \/children\/665f1c2e9b1e8a0012345678 200 \d+ms \[req-123\]$/,
    );
  });

  it('logs the error status and passes the error on', async () => {
    const error = new NotFoundException('Child not found');
    const next: CallHandler = { handle: () => throwError(() => error) };
    await expect(
      lastValueFrom(interceptor.intercept(fakeContext(), next)),
    ).rejects.toBe(error);

    expect(logSpy.mock.calls[0][0]).toMatch(/ 404 \d+ms /);
  });

  it('logs 500 for unknown errors', async () => {
    const next: CallHandler = {
      handle: () => throwError(() => new Error('boom')),
    };
    await expect(
      lastValueFrom(interceptor.intercept(fakeContext(), next)),
    ).rejects.toThrow('boom');
    expect(logSpy.mock.calls[0][0]).toMatch(/ 500 \d+ms /);
  });
});
