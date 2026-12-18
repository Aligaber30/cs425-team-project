import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import type { Model } from 'mongoose';
import { cairoDay } from '../reports/day.js';
import { MessageCreatedData, type WebhookEventDto } from './dto/webhook-event.dto.js';
import { MessageActivity } from './message-activity.schema.js';

/** What the daily report shows about the chat on that day. */
export interface MessageCounts {
  fromFamily: number;
  fromStaff: number;
  lastMessageAt: Date | null;
}

export interface WebhookAnswer {
  received: true;
  type: string;
  /** message.created: true when counted now, false when it was a repeat of an event already counted. */
  counted?: boolean;
  /** Types this service does not use (conversation.read): accepted, so messaging-service does not retry them. */
  ignored?: boolean;
}

export const activityKey = (childId: string, day: string) => `${childId}|${day}`;

@Injectable()
export class MessageActivityService {
  constructor(@InjectModel(MessageActivity.name) private readonly activity: Model<MessageActivity>) {}

  /** Handles one event from messaging-service (its signature is already checked). */
  async handle(event: WebhookEventDto): Promise<WebhookAnswer> {
    if (event.type === 'ping') return { received: true, type: 'ping' };
    if (event.type !== 'message.created') return { received: true, type: event.type, ignored: true };
    const data = await checked(event.data);
    return { received: true, type: event.type, counted: await this.count(event.id, data) };
  }

  /** The counts of these children from `from` (a day) on, keyed by activityKey(childId, day). */
  async since(childIds: string[], from: string): Promise<Map<string, MessageCounts>> {
    return this.load({ childId: { $in: childIds }, day: { $gte: from } });
  }

  /** The counts of these children on one day, keyed by activityKey(childId, day). */
  async onDay(childIds: string[], day: string): Promise<Map<string, MessageCounts>> {
    return this.load({ childId: { $in: childIds }, day });
  }

  // Counts the message once, however often the same event arrives. One atomic update does it:
  // it only matches the child's row for the day when the row does NOT hold this event id yet, and adds
  // the id while it adds 1. A repeat therefore matches nothing; the upsert then tries to make a second
  // row for the same child and day, which the unique index refuses (E11000): that means "seen before".
  // Returns true when counted now, false for a repeat.
  private async count(eventId: string, data: MessageCreatedData, retry = true): Promise<boolean> {
    const sentAt = new Date(data.sentAt);
    const day = cairoDay(sentAt);
    try {
      await this.activity
        .findOneAndUpdate(
          { childId: data.childId, day, eventIds: { $ne: eventId } },
          {
            $set: { childName: data.childName, classroom: data.classroom },
            $inc: data.senderRole === 'parent' ? { fromFamily: 1 } : { fromStaff: 1 },
            $max: { lastMessageAt: sentAt },
            $push: { eventIds: eventId },
          },
          { upsert: true },
        )
        .exec();
      return true;
    } catch (err) {
      if ((err as { code?: number }).code !== 11000) throw err;
      // Either the row already holds this event (a repeat), or another event made the row at the same
      // moment as this one. In that case, try once more: the row exists now, so the update will match.
      const seen = await this.activity.findOne({ childId: data.childId, day, eventIds: eventId }).exec();
      if (seen || !retry) return false;
      return this.count(eventId, data, false);
    }
  }

  private async load(filter: Record<string, unknown>): Promise<Map<string, MessageCounts>> {
    const rows = await this.activity.find(filter).exec();
    return new Map(
      rows.map((r) => [
        activityKey(r.childId, r.day),
        { fromFamily: r.fromFamily, fromStaff: r.fromStaff, lastMessageAt: r.lastMessageAt },
      ]),
    );
  }
}

// Checks the data of a message.created event. A broken event gets 400, which messaging-service logs.
async function checked(data: Record<string, unknown>): Promise<MessageCreatedData> {
  const value = plainToInstance(MessageCreatedData, data);
  const errors = await validate(value, { whitelist: true });
  if (errors.length > 0) {
    const messages = errors.flatMap((e) => Object.values(e.constraints ?? {}));
    throw new BadRequestException(`Bad message.created event: ${messages.join('; ')}`);
  }
  return value;
}
