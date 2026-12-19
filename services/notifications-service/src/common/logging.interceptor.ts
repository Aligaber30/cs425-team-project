import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Observable, tap } from 'rxjs';

// Writes one line per request: method, path, status and how long it took.
// A live stream (SSE) sends many messages, but it is still only ONE request, so it is logged once.
// The login token that the stream carries in its address is hidden, so it never lands in the logs.
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const started = Date.now();
    let logged = false;
    const logOnce = (status: number) => {
      if (logged) return;
      logged = true;
      this.log(req, status, started);
    };
    return next.handle().pipe(
      tap({
        next: () => logOnce(http.getResponse<Response>().statusCode),
        error: (err: { status?: number }) => logOnce(err?.status ?? 500),
      }),
    );
  }

  private log(req: Request, status: number, started: number) {
    const url = req.originalUrl.replace(/([?&]token=)[^&]*/gi, '$1[hidden]');
    this.logger.log(
      `${req.method} ${url} ${status} +${Date.now() - started}ms`,
    );
  }
}
