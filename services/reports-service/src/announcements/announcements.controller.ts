import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/auth/current-user.decorator.js';
import { JwtAuthGuard, type AuthUser } from '../common/auth/jwt-auth.guard.js';
import { Roles } from '../common/auth/roles.decorator.js';
import { RolesGuard } from '../common/auth/roles.guard.js';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe.js';
import { AnnouncementsService } from './announcements.service.js';
import { CreateAnnouncementDto, ListAnnouncementsQuery, UpdateAnnouncementDto } from './dto/announcement.dto.js';

// Reading is public (no token), because the Announcements page is open to everyone and is built by
// the Next.js server (ISR) with no user logged in. So the guards sit on each writing route instead of
// on the whole controller: a token (401 without one) and the admin role (403 otherwise).
@ApiTags('announcements')
@Controller('announcements')
export class AnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get()
  @ApiOperation({ summary: 'Public. Announcements, pinned first, then newest first' })
  list(@Query() query: ListAnnouncementsQuery) {
    return this.announcements.list(query.limit);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Public. One announcement' })
  get(@Param('id', ParseObjectIdPipe) id: string) {
    return this.announcements.get(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admins only. Publish an announcement' })
  create(@Body() dto: CreateAnnouncementDto, @CurrentUser() user: AuthUser) {
    return this.announcements.create(user, dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admins only. Change the title, the text or whether it is pinned' })
  update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateAnnouncementDto) {
    return this.announcements.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Admins only. Delete an announcement' })
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.announcements.remove(id);
  }
}
