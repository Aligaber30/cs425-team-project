import { Injectable, MessageEvent } from '@nestjs/common';
import { interval, map, merge, Observable, Subject } from 'rxjs';

export interface RequestAlert {
  type: 'request.created' | 'request.updated';
  request: Record<string, unknown>;
}

// The live alert for admins. Whenever a sign-up request is created or reviewed, an event is
// pushed to every admin who has the stream open (Server-Sent Events, one-way, server to browser).
@Injectable()
export class AlertsService {
  private readonly events = new Subject<RequestAlert>();

  emit(alert: RequestAlert): void {
    this.events.next(alert);
  }

  // A "ping" every 25 s keeps the connection from being closed by proxies while idle.
  stream(): Observable<MessageEvent> {
    const alerts = this.events.pipe(map((a): MessageEvent => ({ type: a.type, data: a.request })));
    const pings = interval(25_000).pipe(map((): MessageEvent => ({ type: 'ping', data: {} })));
    return merge(alerts, pings);
  }
}
