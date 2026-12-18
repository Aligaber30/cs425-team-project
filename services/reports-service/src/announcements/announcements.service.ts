import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { AuthUser } from '../common/auth/jwt-auth.guard.js';
import { DEFAULT_LIMIT, type CreateAnnouncementDto, type UpdateAnnouncementDto } from './dto/announcement.dto.js';
import { Announcement } from './schemas/announcement.schema.js';

const NOT_FOUND = 'Announcement not found';

@Injectable()
export class AnnouncementsService {
  constructor(@InjectModel(Announcement.name) private readonly announcements: Model<Announcement>) {}

  /** Pinned first, then newest first. */
  async list(limit = DEFAULT_LIMIT): Promise<Announcement[]> {
    return this.announcements.find().sort({ pinned: -1, createdAt: -1 }).limit(limit).exec();
  }

  async get(id: string): Promise<Announcement> {
    const found = await this.announcements.findById(id).exec();
    if (!found) throw new NotFoundException(NOT_FOUND);
    return found;
  }

  async create(user: AuthUser, dto: CreateAnnouncementDto): Promise<Announcement> {
    return this.announcements.create({
      title: dto.title,
      body: dto.body,
      pinned: dto.pinned ?? false,
      authorId: user.sub,
      authorName: user.name,
    });
  }

  async update(id: string, dto: UpdateAnnouncementDto): Promise<Announcement> {
    // ValidationPipe has already dropped unknown fields, so only title, body and pinned can be here.
    const change = Object.fromEntries(Object.entries(dto).filter(([, value]) => value !== undefined));
    if (Object.keys(change).length === 0) throw new BadRequestException('Nothing to change: send a title, body or pinned');
    const updated = await this.announcements
      .findByIdAndUpdate(id, { $set: change }, { returnDocument: 'after', runValidators: true })
      .exec();
    if (!updated) throw new NotFoundException(NOT_FOUND);
    return updated;
  }

  async remove(id: string): Promise<Announcement> {
    const removed = await this.announcements.findByIdAndDelete(id).exec();
    if (!removed) throw new NotFoundException(NOT_FOUND);
    return removed;
  }
}
