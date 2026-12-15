import {
  CallHandler,
  ExecutionContext,
  HttpException,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';

// Logs one line per request: method, path, status, time taken and request id.
// Runs after middleware and guards; errors from pipes and the handler pass through
// it too, so failed requests are logged as well.
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const res = http.getResponse<Response>();
    const started = Date.now();

    const log = (status: number) => {
      const ms = Date.now() - started;
      const id = req.headers['x-request-id'] ?? '-';
      this.logger.log(`${req.method} ${req.originalUrl} ${status} ${ms}ms [${String(id)}]`);
    };

    return next.handle().pipe(
      tap({
        next: () => log(res.statusCode),
        error: (err: unknown) =>
          log(err instanceof HttpException ? err.getStatus() : 500),
      }),
    );
  }
}
