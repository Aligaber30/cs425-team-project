import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

// The caller's Authorization header as it came ("Bearer ..."), to pass on to children-service and
// users-service so they apply their own rules too. This is used instead of @Headers('authorization')
// because Swagger shows a @Headers parameter as a required box in the form, although the
// "Authorize" button already sends the header. Swagger does not list custom decorators like this one.
export const AuthHeader = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string | undefined =>
    ctx.switchToHttp().getRequest<Request>().headers.authorization,
);
