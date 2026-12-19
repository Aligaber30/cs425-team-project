import { Injectable, MessageEvent, OnModuleDestroy } from '@nestjs/common';
import { interval, map, merge, Observable, Subject, takeUntil } from 'rxjs';

export interface FeedItem {
  id: string;
  kind: string;
  data: Record<string, unknown>;
}

// The live part (Server-Sent Events, one-way, server to browser).
// Every admin who has the stream open receives each new notification as it is saved.
@Injectable()
export class LiveFeedService implements OnModuleDestroy {
  private readonly events = new Subject<FeedItem>();
  private readonly closing = new Subject<void>();

  // Lifecycle hook: when the app shuts down, end every open stream so no admin page stays attached.
  onModuleDestroy(): void {
    this.closing.next();
    this.events.complete();
  }

  publish(item: FeedItem): void {
    this.events.next(item);
  }

  // `missed` are notifications saved while this admin was disconnected (found with the Last-Event-ID header).
  // They are sent first, then the new ones. A "ping" every 25 s keeps proxies from closing an idle connection.
  stream(missed: FeedItem[] = []): Observable<MessageEvent> {
    const toEvent = (i: FeedItem): MessageEvent => ({
      id: i.id,
      type: i.kind,
      data: i.data,
    });
    const live = this.events.pipe(map(toEvent));
    const pings = interval(25_000).pipe(
      map((): MessageEvent => ({ type: 'ping', data: {} })),
    );
    const backlog = new Observable<MessageEvent>((sub) => {
      missed.forEach((m) => sub.next(toEvent(m)));
      sub.complete();
    });
    return merge(backlog, live, pings).pipe(takeUntil(this.closing));
  }
}
