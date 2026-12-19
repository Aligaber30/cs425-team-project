import type { NotificationKind } from '../src/notifications-client/notifications-client.service';

// A stand-in for the client of notifications-service: it only remembers what was reported.
export class FakeNotifier {
  reports: { kind: NotificationKind; request: Record<string, any>; userId?: string }[] = [];
  async report(kind: NotificationKind, request: Record<string, unknown>, userId?: string) {
    this.reports.push({ kind, request, userId });
  }
}
