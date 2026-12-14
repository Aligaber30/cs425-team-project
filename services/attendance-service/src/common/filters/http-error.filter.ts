import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Error as MongooseError } from 'mongoose';

// Every error leaves this service in one shape, which also says where and when:
//   { "statusCode": 404, "message": "Record not found",
//     "path": "/attendance/665f...", "timestamp": "2026-12-14T08:00:00.000Z" }
// "message" is always one sentence, so the frontend can show it as it is.
@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger('HttpErrorFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();
    const { statusCode, message } = this.describe(exception, req);
    res.status(statusCode).json({
      statusCode,
      message,
      path: req.originalUrl,
      timestamp: new Date().toISOString(),
    });
  }

  private describe(exception: unknown, req: Request): { statusCode: number; message: string } {
    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      const raw = typeof body === 'string' ? body : (body as { message?: unknown }).message;
      const message = Array.isArray(raw)
        ? raw.join('; ')
        : typeof raw === 'string'
          ? raw
          : exception.message;
      return { statusCode: exception.getStatus(), message };
    }
    if (exception instanceof MongooseError.CastError) {
      return { statusCode: HttpStatus.BAD_REQUEST, message: `Invalid ${exception.path}` };
    }
    if (exception instanceof MongooseError.ValidationError) {
      const message = Object.values(exception.errors).map((e) => e.message).join('; ');
      return { statusCode: HttpStatus.BAD_REQUEST, message };
    }
    // Anything unexpected: log the details here, never send them to the caller.
    this.logger.error(`${req.method} ${req.originalUrl}`, (exception as Error)?.stack ?? String(exception));
    return { statusCode: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Internal server error' };
  }
}
