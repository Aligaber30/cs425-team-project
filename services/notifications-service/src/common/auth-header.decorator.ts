import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

// Custom decorator: gives a route the caller's "Authorization" header, so it can be forwarded to another service.
export const AuthHeader = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string | undefined => {
    return ctx.switchToHttp().getRequest<Request>().headers.authorization;
  },
);
