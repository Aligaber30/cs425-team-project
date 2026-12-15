// Adapted from services/_shared-auth/jwt-auth.guard.ts (Shahd).
// Only change: relative imports end in .js, because this service uses ES modules
// (NestJS 12, "type": "module"); the original has no extension and does not compile here.
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { Role } from './roles.decorator.js';

// What we put inside the login token (the JWT).
export interface AuthUser {
  sub: string; // the user's id
  role: Role;
  name: string;
}

export type AuthedRequest = Request & { user?: AuthUser };

// Lets a request in only when it carries a valid login token:
//   Authorization: Bearer <token>
// The verified token content is saved in request.user.
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(protected readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthedRequest>();
    const token = this.readToken(req);
    if (!token) throw new UnauthorizedException('Please log in first');
    try {
      req.user = await this.jwt.verifyAsync<AuthUser>(token);
      return true;
    } catch {
      throw new UnauthorizedException('Your login has expired, please log in again');
    }
  }

  protected readToken(req: Request): string | undefined {
    const [type, token] = req.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
