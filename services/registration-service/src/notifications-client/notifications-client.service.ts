import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type NotificationKind = 'request.created' | 'request.updated' | 'request.resubmitted';

// Reports every change of a sign-up request to notifications-service (Shahd's other service),
// which saves it and pushes it live to the admins (Server-Sent Events).
//
// A notification is "nice to know", the sign-up itself is what matters. So this never throws and never makes a
// sign-up or an approval wait or fail: if notifications-service is off or slow, we log a warning and carry on.
// If NOTIFICATIONS_SERVICE_URL is not set the reports are switched off, so registration-service still works on its own.
@Injectable()
export class NotificationsClient {
  private readonly logger = new Logger('NotificationsClient');

  constructor(private readonly config: ConfigService) {}

  isEnabled(): boolean {
    return !!this.config.get<string>('NOTIFICATIONS_SERVICE_URL');
  }

  // Returns after the attempt, but always resolves. Callers may `void` it so the answer to the user is not delayed.
  async report(kind: NotificationKind, request: Record<string, unknown>, userId?: string): Promise<void> {
    if (!this.isEnabled()) return;
    const base = (this.config.get<string>('NOTIFICATIONS_SERVICE_URL') ?? '').replace(/\/$/, '');
    const timeoutMs = Number(this.config.get('NOTIFICATIONS_SERVICE_TIMEOUT_MS') ?? 5000);
    try {
      const res = await fetch(`${base}/internal/notifications`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-internal-key': this.config.get<string>('INTERNAL_API_KEY') ?? '' },
        body: JSON.stringify({ kind, title: this.titleFor(kind, request), request, ...(userId ? { userId } : {}) }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`notifications-service answered ${res.status}`);
    } catch (err) {
      this.logger.warn(`could not report "${kind}" to notifications-service: ${(err as Error).message}`);
    }
  }

  private titleFor(kind: NotificationKind, r: Record<string, unknown>): string {
    const who = String(r.name ?? 'someone');
    const role = String(r.role ?? 'user');
    if (kind === 'request.created') return `New ${role} sign-up: ${who}`.slice(0, 160);
    if (kind === 'request.resubmitted') return `Corrected ${role} request sent again: ${who}`.slice(0, 160);
    return `${r.status === 'approved' ? 'Approved' : 'Rejected'} ${role}: ${who}`.slice(0, 160);
  }
}
