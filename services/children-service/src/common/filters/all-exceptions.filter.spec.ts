import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { AllExceptionsFilter } from './all-exceptions.filter.js';

function fakeHost() {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
  const host = {
    switchToHttp: () => ({ getResponse: () => res }),
  } as unknown as ArgumentsHost;
  return { host, res };
}

describe('AllExceptionsFilter', () => {
  const filter = new AllExceptionsFilter();
  let errorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    errorSpy = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });
  afterEach(() => vi.restoreAllMocks());

  it('keeps 404 status and message', () => {
    expect(filter.toBody(new NotFoundException('Child not found'))).toEqual({
      statusCode: 404,
      message: 'Child not found',
    });
  });

  it('keeps 409 status and message', () => {
    expect(
      filter.toBody(new ConflictException('A child with code X already exists')),
    ).toEqual({ statusCode: 409, message: 'A child with code X already exists' });
  });

  it('joins validation messages into one sentence', () => {
    const validation = new BadRequestException([
      'age must not be greater than 6',
      'name should not be empty',
    ]);
    expect(filter.toBody(validation)).toEqual({
      statusCode: 400,
      message: 'age must not be greater than 6; name should not be empty',
    });
  });

  it('turns a Mongoose CastError into 400', () => {
    const cast = Object.assign(new Error('Cast to ObjectId failed'), {
      name: 'CastError',
    });
    expect(filter.toBody(cast)).toEqual({ statusCode: 400, message: 'Invalid id' });
  });

  it('turns a Mongoose ValidationError into 400 with its messages', () => {
    const validation = Object.assign(new Error('Validation failed'), {
      name: 'ValidationError',
      errors: { age: { message: 'Path `age` (9) is more than maximum allowed value (6).' } },
    });
    expect(filter.toBody(validation)).toEqual({
      statusCode: 400,
      message: 'Path `age` (9) is more than maximum allowed value (6).',
    });
  });

  it('turns an unhandled duplicate key error into 409', () => {
    const dup = Object.assign(new Error('E11000'), { code: 11000 });
    expect(filter.toBody(dup).statusCode).toBe(409);
  });

  it('hides unknown errors behind a generic 500 and logs them', () => {
    const { host, res } = fakeHost();
    filter.catch(new Error('secret connection detail'), host);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({
      statusCode: 500,
      message: 'Internal server error',
    });
    expect(errorSpy).toHaveBeenCalled();
  });

  it('sends exactly { statusCode, message } and nothing else', () => {
    const { host, res } = fakeHost();
    filter.catch(new NotFoundException('Child not found'), host);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(Object.keys(res.json.mock.calls[0][0])).toEqual([
      'statusCode',
      'message',
    ]);
  });
});
