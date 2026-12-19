import { CanActivate, ExecutionContext, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { createHmac, timingSafeEqual } from 'node:crypto';

// How old (or how far ahead) a signed request may be. Older ones are refused, so a request someone
// copied cannot be sent again later (a "replay").
export const MAX_AGE_SECONDS = 5 * 60;
const INVALID = 'Invalid webhook signature';

// Lets a request through only when messaging-service really sent it, unchanged. This route has no
// login token (a service calls it, not a person), so the shared secret takes the token's place:
//   expected = "sha256=" + HMAC-SHA256(secret, `${X-Webhook-Timestamp}.${raw body}`) as hex
// It must be checked on the raw bytes as received: JSON parsed and written again may differ.
@Injectable()
export class WebhookSignatureGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const secret = this.config.get<string>('MESSAGING_WEBHOOK_SECRET');
    if (!secret) throw new ServiceUnavailableException('Webhooks are not set up here yet (MESSAGING_WEBHOOK_SECRET is missing)');

    const req = context.switchToHttp().getRequest<Request & { rawBody?: Buffer }>();
    const signature = req.header('x-webhook-signature') ?? '';
    const timestamp = req.header('x-webhook-timestamp') ?? '';
    if (!req.rawBody || !/^\d{1,12}$/.test(timestamp) || !signature.startsWith('sha256=')) {
      throw new UnauthorizedException(INVALID);
    }
    if (Math.abs(Date.now() / 1000 - Number(timestamp)) > MAX_AGE_SECONDS) {
      throw new UnauthorizedException('Webhook request is too old (or its clock is wrong)');
    }

    const expected = createHmac('sha256', secret).update(`${timestamp}.`).update(req.rawBody).digest();
    const given = Buffer.from(signature.slice('sha256='.length), 'hex');
    // timingSafeEqual takes as long for a nearly right signature as for a wrong one, so the time an
    // answer takes gives nothing away. It needs equal lengths, hence the length check first.
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) throw new UnauthorizedException(INVALID);
    return true;
  }
}
