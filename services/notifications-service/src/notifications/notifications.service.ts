import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ChildrenClient } from '../children-client/children-client.service';
import type { CreateNotificationDto } from './dto/create-notification.dto';
import type { ListNotificationsQuery } from './dto/list-notifications.query';
import { LiveFeedService, type FeedItem } from './live-feed.service';
import {
  AdminNotification,
  NotificationDocument,
} from './schemas/notification.schema';

// A notification as one admin sees it.
export interface NotificationView {
  id: string;
  kind: string;
  title: string;
  request: Record<string, unknown>;
  userId: string | null;
  read: boolean;
  createdAt: unknown;
  // Only for an approved parent: how many children are linked to the new account (null = could not find out).
  childrenCount?: number | null;
}

const MISSED_LIMIT = 50;

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(AdminNotification.name)
    private readonly model: Model<NotificationDocument>,
    private readonly feed: LiveFeedService,
    private readonly children: ChildrenClient,
  ) {}

  // Called by registration-service. Saves the notification first, then pushes it to every open stream.
  async create(dto: CreateNotificationDto): Promise<NotificationView> {
    const saved = await this.model.create({
      kind: dto.kind,
      title: dto.title,
      request: dto.request,
      userId: dto.userId ?? null,
      readBy: [],
    });
    const json = saved.toJSON() as unknown as Record<string, unknown>;
    this.feed.publish({
      id: String(json.id),
      kind: dto.kind,
      data: this.shape(json, '') as unknown as Record<string, unknown>,
    });
    return this.shape(json, '');
  }

  async list(
    adminId: string,
    query: ListNotificationsQuery,
    authorization?: string,
  ): Promise<NotificationView[]> {
    const filter = query.unread ? { readBy: { $ne: adminId } } : {};
    const rows = await this.model
      .find(filter)
      .sort({ createdAt: -1 })
      .limit(query.limit ?? 50)
      .exec();
    const views = rows.map((r) =>
      this.shape(r.toJSON() as unknown as Record<string, unknown>, adminId),
    );
    // Integration with Hala's children-service: does a newly approved parent have a child yet?
    await Promise.all(
      views.map(async (v) => {
        if (
          v.kind === 'request.updated' &&
          v.request.status === 'approved' &&
          v.request.role === 'parent' &&
          v.userId
        ) {
          v.childrenCount = await this.children.countForParent(
            v.userId,
            authorization,
          );
        }
      }),
    );
    return views;
  }

  unreadCount(adminId: string): Promise<number> {
    return this.model.countDocuments({ readBy: { $ne: adminId } }).exec();
  }

  async markRead(id: string, adminId: string): Promise<{ read: true }> {
    const done = await this.model
      .updateOne({ _id: id }, { $addToSet: { readBy: adminId } })
      .exec();
    if (!done.matchedCount)
      throw new NotFoundException('Notification not found');
    return { read: true };
  }

  async markAllRead(adminId: string): Promise<{ updated: number }> {
    const done = await this.model
      .updateMany(
        { readBy: { $ne: adminId } },
        { $addToSet: { readBy: adminId } },
      )
      .exec();
    return { updated: done.modifiedCount };
  }

  // What this admin missed while the stream was closed: everything saved after the last event they received.
  async missedSince(lastEventId?: string): Promise<FeedItem[]> {
    if (!lastEventId || !/^[a-f0-9]{24}$/i.test(lastEventId)) return [];
    const rows = await this.model
      .find({ _id: { $gt: lastEventId } })
      .sort({ _id: 1 })
      .limit(MISSED_LIMIT)
      .exec();
    return rows.map((r) => {
      const json = r.toJSON() as unknown as Record<string, unknown>;
      return {
        id: String(json.id),
        kind: String(json.kind),
        data: this.shape(json, '') as unknown as Record<string, unknown>,
      };
    });
  }

  private shape(
    json: Record<string, unknown>,
    adminId: string,
  ): NotificationView {
    const readBy = (json.readBy as string[] | undefined) ?? [];
    return {
      id: String(json.id),
      kind: String(json.kind),
      title: String(json.title),
      request: (json.request as Record<string, unknown>) ?? {},
      userId: (json.userId as string | null) ?? null,
      read: !!adminId && readBy.includes(adminId),
      createdAt: json.createdAt,
    };
  }
}
