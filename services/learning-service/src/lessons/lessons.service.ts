import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { AuthUser } from '../common/auth/jwt-auth.guard.js';
import { CreateLessonDto } from './dto/create-lesson.dto.js';
import { UpdateLessonDto } from './dto/update-lesson.dto.js';
import { Lesson, LessonDocument } from './schemas/lesson.schema.js';

const LIST_LIMIT = 200;
const PLAN_DAYS = 7;

// The calendar day in Cairo, "2026-12-16", whatever time zone the server runs in.
export function cairoDay(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(date);
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

@Injectable()
export class LessonsService {
  constructor(@InjectModel(Lesson.name) private readonly lessons: Model<Lesson>) {}

  create(dto: CreateLessonDto, teacher: AuthUser): Promise<LessonDocument> {
    return this.lessons.create({ ...dto, teacherId: teacher.sub, teacherName: teacher.name });
  }

  findAll(): Promise<LessonDocument[]> {
    return this.lessons.find().sort({ day: -1, classroom: 1 }).limit(LIST_LIMIT).exec();
  }

  // Today and the next 6 days. Public, so no ids leave the service.
  async plan() {
    const from = cairoDay(new Date());
    const to = addDays(from, PLAN_DAYS - 1);
    const lessons = await this.lessons
      .find({ day: { $gte: from, $lte: to } })
      .select('-_id classroom day subject title description teacherName')
      .sort({ day: 1, classroom: 1 })
      .exec();
    return { from, to, lessons };
  }

  async update(id: string, dto: UpdateLessonDto): Promise<LessonDocument> {
    const lesson = await this.lessons
      .findByIdAndUpdate(id, dto, { returnDocument: 'after', runValidators: true })
      .exec();
    if (!lesson) throw new NotFoundException('Lesson not found');
    return lesson;
  }

  async remove(id: string): Promise<LessonDocument> {
    const lesson = await this.lessons.findByIdAndDelete(id).exec();
    if (!lesson) throw new NotFoundException('Lesson not found');
    return lesson;
  }
}
