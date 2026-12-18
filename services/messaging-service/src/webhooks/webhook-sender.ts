import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { Delivery, type DeliveryAttempt } from './schemas/delivery.schema.js';
import { Webhook } from './schemas/webhook.schema.js';
import { ATTEMPT_HEADER, EVENT_ID_HEADER, EVENT_TYPE_HEADER, sign, SIGNATURE_HEADER, TIMESTAMP_HEADER } from './signature.js';

// After a failed try, wait this long before the next one: 5 seconds, 30 seconds, then 2 minutes.
// So an event is tried 4 times in all before it is marked "failed".
const DEFAULT_RETRY_DELAYS_MS = [5_000, 30_000, 120_000];
const DEFAULT_TIMEOUT_MS = 5_000;
const DEFAULT_POLL_MS = 1_000;
const RESPONSE_KEEP = 200;

type DeliveryRow = Delivery & { _id: unknown };

// Sends the saved deliveries. A timer looks every second for deliveries that are due (new ones, and
// retries whose wait is over), and a new event wakes it at once so it goes out without delay.
// Because the queue is in MongoDB, a restart loses nothing: the retries carry on afterwards.
@Injectable()
export class WebhookSender implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger('Webhooks');
  private readonly retryDelays: number[];
  private readonly timeoutMs: number;
  private readonly pollMs: number;
  private timer?: NodeJS.Timeout;
  private running?: Promise<void>;
  private again = false;

  constructor(
    @InjectModel(Webhook.name) private readonly webhooks: Model<Webhook>,
    @InjectModel(Delivery.name) private readonly deliveries: Model<Delivery>,
    config: ConfigService,
  ) {
    this.retryDelays = parseDelays(config.get<string>('WEBHOOK_RETRY_DELAYS_MS')) ?? DEFAULT_RETRY_DELAYS_MS;
    this.timeoutMs = Number(config.get<string>('WEBHOOK_TIMEOUT_MS')) || DEFAULT_TIMEOUT_MS;
    this.pollMs = Number(config.get<string>('WEBHOOK_POLL_MS')) || DEFAULT_POLL_MS;
  }

  /** How many tries an event gets in all. */
  get maxAttempts(): number {
    return this.retryDelays.length + 1;
  }

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.run(), this.pollMs);
    this.timer.unref();
  }

  async onModuleDestroy(): Promise<void> {
    clearInterval(this.timer);
    await this.running; // let a POST on its way finish and be written down
  }

  /** Sends everything that is due. Safe to call often: only one round runs at a time. */
  run(): Promise<void> {
    if (this.running) {
      this.again = true; // something new came in while sending: look once more at the end
      return this.running;
    }
    this.running = this.sendAllDue()
      .catch((err: unknown) => this.logger.error(`Sending webhooks failed: ${String(err)}`))
      .finally(() => (this.running = undefined));
    return this.running;
  }

  private async sendAllDue(): Promise<void> {
    do {
      this.again = false;
      while (await this.sendNextDue()) {
        // keep going until nothing is due
      }
    } while (this.again);
  }

  // Takes one due delivery and sends it. Moving its nextAttemptAt a little ahead "claims" it, so it is
  // not picked again while the POST is on its way (even by a second copy of this service).
  private async sendNextDue(): Promise<boolean> {
    const now = new Date();
    const claimed = await this.deliveries
      .findOneAndUpdate(
        { status: 'pending', nextAttemptAt: { $lte: now } },
        { $set: { nextAttemptAt: new Date(now.getTime() + this.timeoutMs + 10_000) } },
        { sort: { nextAttemptAt: 1 }, returnDocument: 'after' },
      )
      .exec();
    if (!claimed) return false;
    await this.attempt(claimed as DeliveryRow);
    return true;
  }

  private async attempt(delivery: DeliveryRow): Promise<void> {
    const attempt = delivery.attempts + 1;
    const hook = await this.webhooks.findById(delivery.webhookId).exec();
    if (!hook || !hook.active) {
      await this.record(delivery, attempt, { ok: false, statusCode: 0, error: 'The webhook was deleted or switched off', response: '', ms: 0 }, true);
      return;
    }

    const body = JSON.stringify(delivery.payload);
    const timestamp = Math.floor(Date.now() / 1000);
    const started = Date.now();
    let result: Omit<DeliveryAttempt, 'attempt' | 'at'>;
    try {
      const res = await fetch(hook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'wws-messaging-webhooks/1.0',
          [EVENT_ID_HEADER]: delivery.eventId,
          [EVENT_TYPE_HEADER]: delivery.event,
          [TIMESTAMP_HEADER]: String(timestamp),
          [SIGNATURE_HEADER]: sign(hook.secret, timestamp, body),
          [ATTEMPT_HEADER]: String(attempt),
        },
        body,
        redirect: 'manual', // a redirect is an answer to report, never followed to another address
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      const response = (await res.text().catch(() => '')).slice(0, RESPONSE_KEEP);
      result = { ok: res.ok, statusCode: res.status, error: res.ok ? '' : `Answered ${res.status}`, response, ms: Date.now() - started };
    } catch (err) {
      result = { ok: false, statusCode: 0, error: describe(err, this.timeoutMs), response: '', ms: Date.now() - started };
    }
    await this.record(delivery, attempt, result, false);
  }

  private async record(
    delivery: DeliveryRow,
    attempt: number,
    result: Omit<DeliveryAttempt, 'attempt' | 'at'>,
    stop: boolean,
  ): Promise<void> {
    const entry: DeliveryAttempt = { attempt, at: new Date(), ...result };
    const giveUp = !result.ok && (stop || attempt >= this.maxAttempts);
    const set = result.ok
      ? { status: 'delivered', deliveredAt: entry.at, nextAttemptAt: null }
      : giveUp
        ? { status: 'failed', nextAttemptAt: null }
        : { status: 'pending', nextAttemptAt: new Date(Date.now() + this.retryDelays[attempt - 1]) };
    await this.deliveries
      .updateOne({ _id: delivery._id }, { $set: { ...set, attempts: attempt }, $push: { log: entry } })
      .exec();

    const what = `${delivery.event} ${delivery.eventId} -> webhook ${String(delivery.webhookId)}, try ${attempt}/${this.maxAttempts}`;
    if (result.ok) this.logger.log(`${what}: delivered (${result.statusCode}, ${result.ms} ms)`);
    else if (giveUp) this.logger.warn(`${what}: ${result.error}. Giving up.`);
    else this.logger.warn(`${what}: ${result.error}. Trying again in ${this.retryDelays[attempt - 1] / 1000} s.`);
  }
}

// "5000,30000,120000" -> [5000, 30000, 120000]. Anything not valid means "use the default".
function parseDelays(value?: string): number[] | undefined {
  if (!value) return undefined;
  const delays = value.split(',').map((part) => Number(part.trim()));
  return delays.length > 0 && delays.every((d) => Number.isInteger(d) && d >= 0) ? delays : undefined;
}

// Turns a fetch error into words for the deliveries log.
function describe(err: unknown, timeoutMs: number): string {
  const error = err as { name?: string; cause?: { code?: string } };
  if (error?.name === 'TimeoutError') return `No answer within ${timeoutMs} ms`;
  if (error?.cause?.code) return `Not reachable (${error.cause.code})`;
  return 'Not reachable';
}
