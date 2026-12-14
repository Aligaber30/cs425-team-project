import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

// Writes one line per request once the answer has been sent:
//   POST /attendance/scan 200 84ms
// Middleware runs before the guards, so requests rejected for a missing login
// (401) or a wrong role (403) are logged too.
@Injectable()
export class RequestLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger('HTTP');

  use(req: Request, res: Response, next: NextFunction): void {
    const started = performance.now();
    res.on('finish', () => {
      const ms = Math.round(performance.now() - started);
      this.logger.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${ms}ms`);
    });
    next();
  }
}
