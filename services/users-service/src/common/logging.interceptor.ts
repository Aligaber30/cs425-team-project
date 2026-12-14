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
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const req = http.getRequest<Request>();
    const started = Date.now();
    return next.handle().pipe(
      tap({
        next: () => this.log(req, http.getResponse<Response>().statusCode, started),
        error: (err: { status?: number }) => this.log(req, err?.status ?? 500, started),
      }),
    );
  }

  private log(req: Request, status: number, started: number) {
    this.logger.log(`${req.method} ${req.originalUrl} ${status} +${Date.now() - started}ms`);
  }
}
