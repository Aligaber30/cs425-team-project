import { Body, Controller, Delete, Get, Param, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthHeader } from '../common/auth/auth-header.decorator.js';
import { CurrentUser } from '../common/auth/current-user.decorator.js';
import { JwtAuthGuard, type AuthUser } from '../common/auth/jwt-auth.guard.js';
import { Roles } from '../common/auth/roles.decorator.js';
import { RolesGuard } from '../common/auth/roles.guard.js';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe.js';
import { ParseDayPipe } from './day.js';
import { ClassReportsQuery, RecentReportsQuery } from './dto/list-reports.query.js';
import { SaveReportDto } from './dto/save-report.dto.js';
import { ReportsService } from './reports.service.js';

// Every route needs a login token (401 without one) and one of the listed roles (403 otherwise).
// Which child a user may open is decided in ReportAccess, with children-service and users-service.
// The caller's Authorization header is passed on to those services, so they apply their own rules too.
@ApiTags('daily reports')
@ApiBearerAuth()
@Controller('reports')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Put('child/:childId/:day')
  @Roles('teacher')
  @ApiOperation({ summary: "Write (or update) a child's report for one day. Teachers of the child's class only" })
  save(
    @Param('childId', ParseObjectIdPipe) childId: string,
    @Param('day', ParseDayPipe) day: string,
    @Body() dto: SaveReportDto,
    @CurrentUser() user: AuthUser,
    @AuthHeader() authorization?: string,
  ) {
    return this.reports.save(user, childId, day, dto, authorization);
  }

  @Get('classroom')
  @Roles('teacher', 'admin')
  @ApiOperation({ summary: "One day of a class: every child with their report or null. A teacher gets their own class" })
  forClass(
    @Query() query: ClassReportsQuery,
    @CurrentUser() user: AuthUser,
    @AuthHeader() authorization?: string,
  ) {
    return this.reports.forClass(user, query, authorization);
  }

  @Get('my-children')
  @Roles('parent')
  @ApiOperation({ summary: "A parent's children, each with their reports of the last days (default 14)" })
  forMyChildren(
    @Query() query: RecentReportsQuery,
    @CurrentUser() user: AuthUser,
    @AuthHeader() authorization?: string,
  ) {
    return this.reports.forMyChildren(user, query, authorization);
  }

  @Get('child/:childId')
  @Roles('parent', 'teacher', 'admin')
  @ApiOperation({ summary: "One child's reports of the last days (default 14), newest first" })
  forChild(
    @Param('childId', ParseObjectIdPipe) childId: string,
    @Query() query: RecentReportsQuery,
    @CurrentUser() user: AuthUser,
    @AuthHeader() authorization?: string,
  ) {
    return this.reports.forChild(user, childId, query, authorization);
  }

  @Delete(':id')
  @Roles('teacher', 'admin')
  @ApiOperation({ summary: 'Delete a report. A teacher only for children of their class' })
  remove(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
    @AuthHeader() authorization?: string,
  ) {
    return this.reports.remove(user, id, authorization);
  }
}
