import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { AuthedRequest, AuthUser } from './jwt-auth.guard';

// A custom parameter decorator: puts the logged-in user (from the verified token) straight into a handler.
//   me(@CurrentUser() user: AuthUser) { ... }       the whole token content
//   me(@CurrentUser('sub') id: string) { ... }      just one field
export const CurrentUser = createParamDecorator(
  (field: keyof AuthUser | undefined, ctx: ExecutionContext) => {
    const user = ctx.switchToHttp().getRequest<AuthedRequest>().user;
    return field ? user?.[field] : user;
  },
);
