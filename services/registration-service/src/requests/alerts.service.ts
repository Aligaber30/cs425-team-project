import { Injectable, MessageEvent, OnModuleDestroy } from '@nestjs/common';
import { interval, map, merge, Observable, Subject, takeUntil } from 'rxjs';

export interface RequestAlert {
  type: 'request.created' | 'request.updated' | 'request.resubmitted';
  request: Record<string, unknown>;
}

// The live alert for admins. Whenever a sign-up request is created, reviewed or resubmitted, an event is
// pushed to every admin who has the stream open (Server-Sent Events, one-way, server to browser).
@Injectable()
export class AlertsService implements OnModuleDestroy {
  private readonly events = new Subject<RequestAlert>();
  private readonly closing = new Subject<void>();

  // Lifecycle hook: when the app shuts down, end the stream so every open admin page is released.
  onModuleDestroy(): void {
    this.closing.next();
    this.events.complete();
  }

  emit(alert: RequestAlert): void {
    this.events.next(alert);
  }

  // A "ping" every 25 s keeps the connection from being closed by proxies while idle.
  stream(): Observable<MessageEvent> {
    const alerts = this.events.pipe(map((a): MessageEvent => ({ type: a.type, data: a.request })));
    const pings = interval(25_000).pipe(map((): MessageEvent => ({ type: 'ping', data: {} })));
    return merge(alerts, pings).pipe(takeUntil(this.closing));
  }
}
