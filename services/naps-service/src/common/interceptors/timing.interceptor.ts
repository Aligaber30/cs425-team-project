import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import type { Response } from 'express';
import { Observable, tap } from 'rxjs';

// Measures how long the route handler took and sends it back in a header:
//   X-Response-Time: 12ms
// on successful answers and on errors, so slow endpoints are easy to spot.
@Injectable()
export class TimingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const started = performance.now();
    const res = context.switchToHttp().getResponse<Response>();
    const stamp = () => {
      if (!res.headersSent) {
        res.setHeader('X-Response-Time', `${Math.round(performance.now() - started)}ms`);
      }
    };
    return next.handle().pipe(tap({ next: stamp, error: stamp }));
  }
}
