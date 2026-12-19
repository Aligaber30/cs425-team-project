import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ActivityModule } from '../activity/activity.module.js';
import { ChildrenClient } from '../clients/children.client.js';
import { CareClient } from '../day-summary/care.client.js';
import { DaySummaryService } from '../day-summary/day-summary.service.js';
import { UsersClient } from '../clients/users.client.js';
import { ReportAccess } from './report-access.js';
import { ReportsController } from './reports.controller.js';
import { ReportsService } from './reports.service.js';
import { Report, ReportSchema } from './schemas/report.schema.js';

@Module({
  imports: [ActivityModule, MongooseModule.forFeature([{ name: Report.name, schema: ReportSchema }])],
  controllers: [ReportsController],
  providers: [ReportsService, ReportAccess, ChildrenClient, UsersClient, CareClient, DaySummaryService],
  exports: [ReportsService],
})
export class ReportsModule {}
