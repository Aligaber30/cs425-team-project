import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { JwtAuthGuard } from './jwt-auth.guard';

// The browser's EventSource (used for the live stream) cannot send an Authorization header,
// so this guard also accepts the token as ?token=... . Use it only on the stream route.
@Injectable()
export class JwtQueryAuthGuard extends JwtAuthGuard {
  protected override readToken(req: Request): string | undefined {
    const fromHeader = super.readToken(req);
    if (fromHeader) return fromHeader;
    const q = req.query.token;
    return typeof q === 'string' ? q : undefined;
  }
}
