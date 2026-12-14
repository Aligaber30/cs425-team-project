import {
  ArgumentsHost,
  BadRequestException,
  CallHandler,
  ExecutionContext,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { EventEmitter } from 'node:events';
import { Error as MongooseError } from 'mongoose';
import { lastValueFrom, of, throwError } from 'rxjs';
import { HttpErrorFilter } from './filters/http-error.filter.js';
import { TimingInterceptor } from './interceptors/timing.interceptor.js';
import { RequestLoggerMiddleware } from './middleware/request-logger.middleware.js';

describe('HttpErrorFilter', () => {
  function run(exception: unknown) {
    const res = { status: vi.fn().mockReturnThis(), json: vi.fn() };
    const host = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET', originalUrl: '/attendance/x' }),
        getResponse: () => res,
      }),
    } as unknown as ArgumentsHost;
    new HttpErrorFilter().catch(exception, host);
    return { status: res.status.mock.calls[0][0], body: res.json.mock.calls[0][0] };
  }

  it('answers { statusCode, message, path, timestamp }', () => {
    const { status, body } = run(new NotFoundException('Record not found'));
    expect(status).toBe(404);
    expect(body).toEqual({
      statusCode: 404,
      message: 'Record not found',
      path: '/attendance/x',
      timestamp: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
    });
  });

  it('joins validation messages into one sentence', () => {
    const { body } = run(new BadRequestException(['date must be a valid date', 'status must be present or absent']));
    expect(body.message).toBe('date must be a valid date; status must be present or absent');
  });

  it('turns a Mongoose CastError into 400', () => {
    const { status, body } = run(new MongooseError.CastError('ObjectId', 'abc', '_id'));
    expect(status).toBe(400);
    expect(body.message).toBe('Invalid _id');
  });

  it('hides unexpected errors behind 500 and logs them', () => {
    const log = vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const { status, body } = run(new Error('database password is wrong'));
    expect(status).toBe(500);
    expect(body.message).toBe('Internal server error');
    expect(log).toHaveBeenCalled();
    log.mockRestore();
  });
});

describe('TimingInterceptor', () => {
  function setup() {
    const res = { headersSent: false, setHeader: vi.fn() };
    const ctx = { switchToHttp: () => ({ getResponse: () => res }) } as unknown as ExecutionContext;
    return { res, ctx };
  }

  it('adds X-Response-Time to a successful answer', async () => {
    const { res, ctx } = setup();
    const handler: CallHandler = { handle: () => of('ok') };
    await lastValueFrom(new TimingInterceptor().intercept(ctx, handler));
    expect(res.setHeader).toHaveBeenCalledWith('X-Response-Time', expect.stringMatching(/^\d+ms$/));
  });

  it('adds it to errors too, and lets the error continue to the filter', async () => {
    const { res, ctx } = setup();
    const handler: CallHandler = { handle: () => throwError(() => new NotFoundException()) };
    await expect(lastValueFrom(new TimingInterceptor().intercept(ctx, handler))).rejects.toThrow(NotFoundException);
    expect(res.setHeader).toHaveBeenCalledWith('X-Response-Time', expect.any(String));
  });
});

describe('RequestLoggerMiddleware', () => {
  it('logs method, path, status and time once the answer is sent', () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const res = Object.assign(new EventEmitter(), { statusCode: 401 });
    const next = vi.fn();
    new RequestLoggerMiddleware().use(
      { method: 'POST', originalUrl: '/attendance/scan' } as never,
      res as never,
      next,
    );
    expect(next).toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
    res.emit('finish');
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/^POST \/attendance\/scan 401 \d+ms$/));
    log.mockRestore();
  });
});
