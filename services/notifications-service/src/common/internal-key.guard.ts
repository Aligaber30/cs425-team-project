import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';

// Protects the routes that only other services may call (never the browser).
// The caller sends the shared secret in the "x-internal-key" header.
@Injectable()
export class InternalKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get<string>('INTERNAL_API_KEY');
    const sent = context
      .switchToHttp()
      .getRequest<Request>()
      .header('x-internal-key');
    if (!expected || !sent) throw new ForbiddenException('Internal route');
    const a = Buffer.from(expected);
    const b = Buffer.from(sent);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      throw new ForbiddenException('Internal route');
    }
    return true;
  }
}
