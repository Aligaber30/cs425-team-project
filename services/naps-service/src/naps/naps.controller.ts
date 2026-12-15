import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '../common/auth/current-user.decorator.js';
import type { AuthUser } from '../common/auth/jwt-auth.guard.js';
import { Role } from '../common/auth/role.decorator.js';
import { ParseDayPipe } from '../common/pipes/parse-day.pipe.js';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe.js';
import { ParseSincePipe } from '../common/pipes/parse-since.pipe.js';
import { CreateNapDto } from './dto/create-nap.dto.js';
import { EndNapDto } from './dto/end-nap.dto.js';
import { UpdateNapDto } from './dto/update-nap.dto.js';
import { NapsService } from './naps.service.js';

// Every route except GET /naps/summary needs a login token (401 without one) and one of the
// roles in @Role(...) (403 otherwise):
//   admin, teacher - start, end, read, change and delete naps
//   parent         - read only their own child's naps
@Controller('naps')
export class NapsController {
  constructor(private readonly napsService: NapsService) {}

  // The child falls asleep.
  @Post()
  @Role('admin', 'teacher')
  start(
    @Body() dto: CreateNapDto,
    @CurrentUser() user: AuthUser,
    @Headers('authorization') authorization?: string,
  ) {
    return this.napsService.start(dto, user, authorization);
  }

  // GET /naps                  -> all naps
  // GET /naps?date=2026-12-14  -> one day's naps
  @Get()
  @Role('admin', 'teacher')
  findAll(@Query('date', ParseDayPipe) day?: Date) {
    return this.napsService.findAll(day);
  }

  // Today's numbers for the whole nursery (no names, no ids). Open without a login (ISR page).
  @Get('summary')
  summary() {
    return this.napsService.summary();
  }

  // GET /naps/child/:childId?date=2026-12-14&since=2026-12-14T08:05:00.000Z
  // The parent's "my child's day" page asks this every few seconds with the time of its last answer.
  @Get('child/:childId')
  @Role('admin', 'teacher', 'parent')
  findByChild(
    @Param('childId') childId: string,
    @CurrentUser() user: AuthUser,
    @Headers('authorization') authorization?: string,
    @Query('date', ParseDayPipe) day?: Date,
    @Query('since', ParseSincePipe) since?: Date,
  ) {
    return this.napsService.findByChild(childId, user, authorization, day, since);
  }

  // The child wakes up.
  @Patch(':id/end')
  @Role('admin', 'teacher')
  end(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: EndNapDto) {
    return this.napsService.end(id, dto);
  }

  @Patch(':id')
  @Role('admin', 'teacher')
  update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateNapDto) {
    return this.napsService.update(id, dto);
  }

  @Delete(':id')
  @Role('admin', 'teacher')
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.napsService.remove(id);
  }
}
