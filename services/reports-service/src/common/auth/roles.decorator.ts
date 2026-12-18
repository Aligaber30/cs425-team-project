// Copied from services/_shared-auth/roles.decorator.ts (Shahd). Unchanged.
import { SetMetadata } from '@nestjs/common';

export type Role = 'parent' | 'teacher' | 'admin';
export const ROLES_KEY = 'roles';

// Marks which roles may call a route. Use it together with JwtAuthGuard and RolesGuard:
//   @UseGuards(JwtAuthGuard, RolesGuard)
//   @Roles('admin')
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
