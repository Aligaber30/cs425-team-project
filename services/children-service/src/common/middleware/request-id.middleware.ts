import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export const REQUEST_ID_HEADER = 'x-request-id';

// Only short, simple ids from callers are reused, so nothing odd ends up in the logs.
const SAFE_ID = /^[\w-]{1,100}$/;

// Runs first for every request. Reuses the caller's X-Request-Id (for example one
// sent by attendance-service) or creates a new one, then puts it on the request
// for the logging interceptor and on the response for the caller.
@Injectable()
export class RequestIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const incoming = req.headers[REQUEST_ID_HEADER];
    const id =
      typeof incoming === 'string' && SAFE_ID.test(incoming)
        ? incoming
        : randomUUID();

    req.headers[REQUEST_ID_HEADER] = id;
    res.setHeader('X-Request-Id', id);
    next();
  }
}
