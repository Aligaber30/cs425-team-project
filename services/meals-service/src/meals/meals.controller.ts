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
import { CreateMealDto } from './dto/create-meal.dto.js';
import { UpdateMealDto } from './dto/update-meal.dto.js';
import { MealsService } from './meals.service.js';

// Every route except GET /meals/summary needs a login token (401 without one) and one of the
// roles in @Role(...) (403 otherwise):
//   admin, teacher - log, read, change and delete meals
//   parent         - read only their own child's meals
@Controller('meals')
export class MealsController {
  constructor(private readonly mealsService: MealsService) {}

  @Post()
  @Role('admin', 'teacher')
  create(
    @Body() dto: CreateMealDto,
    @CurrentUser() user: AuthUser,
    @Headers('authorization') authorization?: string,
  ) {
    return this.mealsService.create(dto, user, authorization);
  }

  // GET /meals                  -> all meals
  // GET /meals?date=2026-12-14  -> one day's meals
  @Get()
  @Role('admin', 'teacher')
  findAll(@Query('date', ParseDayPipe) day?: Date) {
    return this.mealsService.findAll(day);
  }

  // Today's counts for the whole nursery (no names, no ids). Open without a login (ISR page).
  @Get('summary')
  summary() {
    return this.mealsService.summary();
  }

  // GET /meals/child/:childId?date=2026-12-14&since=2026-12-14T08:05:00.000Z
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
    return this.mealsService.findByChild(childId, user, authorization, day, since);
  }

  @Patch(':id')
  @Role('admin', 'teacher')
  update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateMealDto) {
    return this.mealsService.update(id, dto);
  }

  @Delete(':id')
  @Role('admin', 'teacher')
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.mealsService.remove(id);
  }
}
