import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { ChildrenClient, type ChildRef } from '../clients/children.client.js';
import { activityKey, MessageActivityService, type MessageCounts } from '../activity/message-activity.service.js';
import type { AuthUser } from '../common/auth/jwt-auth.guard.js';
import { DaySummaryService, type MealsAndNaps } from '../day-summary/day-summary.service.js';
import { cairoDay, daysBefore } from './day.js';
import { DEFAULT_DAYS, type ClassReportsQuery, type RecentReportsQuery } from './dto/list-reports.query.js';
import type { SaveReportDto } from './dto/save-report.dto.js';
import { ReportAccess } from './report-access.js';
import { Report } from './schemas/report.schema.js';

/** A report's fields as a plain object (not a Mongoose document). */
type ReportFields = { [K in keyof Report]: Report[K] };

/** A report with the rest of its day: the chat activity (from messaging-service's webhooks, null when
 *  none) and what the child ate and how they slept (from Ali's meals-service and naps-service). */
export type ReportWithMessages = ReportFields & { messages: MessageCounts | null; mealsAndNaps: MealsAndNaps };

export interface ClassDay {
  classroom: string;
  day: string;
  /** Every child of the class, with their report for the day or null when none is written yet,
   *  how many chat messages the family and the teachers sent that day, and the child's meals and naps. */
  children: {
    childId: string;
    childName: string;
    report: Report | null;
    messages: MessageCounts | null;
    mealsAndNaps: MealsAndNaps;
  }[];
}

export interface ChildReports {
  childId: string;
  childName: string;
  classroom: string;
  /** Newest day first. */
  reports: ReportWithMessages[];
}

@Injectable()
export class ReportsService {
  constructor(
    @InjectModel(Report.name) private readonly reports: Model<Report>,
    private readonly access: ReportAccess,
    private readonly children: ChildrenClient,
    private readonly activity: MessageActivityService,
    private readonly daySummary: DaySummaryService,
  ) {}

  /** Writes the child's report for the day, or updates it when one exists (one report per child per day). */
  async save(user: AuthUser, childId: string, day: string, dto: SaveReportDto, authorization?: string): Promise<Report> {
    const child = await this.access.openChild(user, childId, authorization);
    const saved = await this.reports
      .findOneAndUpdate(
        { childId, day },
        {
          $set: {
            childName: child.name,
            classroom: child.classroom,
            mood: dto.mood,
            note: dto.note,
            needs: dto.needs ?? '',
            teacherId: user.sub,
            teacherName: user.name,
          },
        },
        { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
      )
      .exec();
    return saved as Report;
  }

  /** One day of a class: every child, with or without a report, so the teacher sees who is still missing. */
  async forClass(user: AuthUser, query: ClassReportsQuery, authorization?: string): Promise<ClassDay> {
    const classroom =
      user.role === 'teacher' ? await this.access.teacherClassroom(user, authorization) : (query.classroom ?? '').trim();
    if (!classroom) throw new BadRequestException('Please choose a class (?classroom=)');
    const day = query.day ?? cairoDay(new Date());
    const kids = await this.children.listByClassroom(classroom, authorization);
    const ids = kids.map((k) => String(k._id));
    const [found, messages, care] = await Promise.all([
      this.reports.find({ childId: { $in: ids }, day }).exec(),
      this.activity.onDay(ids, day),
      this.daySummary.forDay(day, authorization),
    ]);
    const byChild = new Map(found.map((r) => [r.childId, r as Report]));
    return {
      classroom,
      day,
      children: kids
        .map((k) => ({
          childId: String(k._id),
          childName: k.name,
          report: byChild.get(String(k._id)) ?? null,
          messages: messages.get(activityKey(String(k._id), day)) ?? null,
          mealsAndNaps: care(String(k._id), day),
        }))
        .sort((a, b) => a.childName.localeCompare(b.childName)),
    };
  }

  /** The last days of one child's reports. */
  async forChild(user: AuthUser, childId: string, query: RecentReportsQuery, authorization?: string): Promise<ChildReports> {
    const child = await this.access.openChild(user, childId, authorization);
    const [reports] = await this.recent([child], query.days, authorization);
    return { childId, childName: child.name, classroom: child.classroom, reports };
  }

  /** A parent's children, each with their last days of reports (one call for the parent's page). */
  async forMyChildren(user: AuthUser, query: RecentReportsQuery, authorization?: string): Promise<ChildReports[]> {
    const kids = await this.children.listByParent(user.sub, authorization);
    const lists = await this.recent(kids, query.days, authorization);
    return kids.map((k, i) => ({ childId: String(k._id), childName: k.name, classroom: k.classroom, reports: lists[i] }));
  }

  /** Deletes a report. A teacher may only delete reports of children in their class. */
  async remove(user: AuthUser, id: string, authorization?: string): Promise<Report> {
    const report = await this.reports.findById(id).exec();
    if (!report) throw new NotFoundException('Report not found');
    if (user.role === 'teacher') await this.access.openChild(user, report.childId, authorization);
    await this.reports.deleteOne({ _id: id }).exec();
    return report as Report;
  }

  // Reports of these children from the last `days` days (today included), newest first, one list per child,
  // each with the chat activity, the meals and the naps of its day.
  private async recent(kids: ChildRef[], days = DEFAULT_DAYS, authorization?: string): Promise<ReportWithMessages[][]> {
    const ids = kids.map((k) => String(k._id));
    const from = daysBefore(cairoDay(new Date()), days - 1);
    const [rows, messages, care] = await Promise.all([
      this.reports.find({ childId: { $in: ids }, day: { $gte: from } }).sort({ day: -1 }).exec(),
      this.activity.since(ids, from),
      this.daySummary.forChildren(ids, authorization),
    ]);
    const withMessages = rows.map((r) => ({
      ...plain(r),
      messages: messages.get(activityKey(r.childId, r.day)) ?? null,
      mealsAndNaps: care(r.childId, r.day),
    }));
    return ids.map((id) => withMessages.filter((r) => r.childId === id));
  }
}

// A Mongoose document as a plain object, so fields can be added to it before it is sent as JSON.
function plain(report: Report): ReportFields {
  const doc = report as Report & { toObject?: () => ReportFields };
  return typeof doc.toObject === 'function' ? doc.toObject() : { ...(report as ReportFields) };
}
