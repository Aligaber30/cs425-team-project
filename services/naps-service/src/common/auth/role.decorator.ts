import { applyDecorators, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import { Roles, type Role as RoleName } from './roles.decorator.js';
import { RolesGuard } from './roles.guard.js';

// Custom decorator: one line that says who may call a route.
//   @Role('admin', 'teacher')
// is the same as writing
//   @UseGuards(JwtAuthGuard, RolesGuard)
//   @Roles('admin', 'teacher')
// so a route can never get the role list but forget the login check.
// No token or an invalid one -> 401; a role that is not listed -> 403.
export function Role(...roles: RoleName[]) {
  return applyDecorators(UseGuards(JwtAuthGuard, RolesGuard), Roles(...roles));
}
