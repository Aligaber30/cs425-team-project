import { Body, Controller, Delete, Get, Headers, Param, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/auth/current-user.decorator.js';
import { JwtAuthGuard, type AuthUser } from '../common/auth/jwt-auth.guard.js';
import { Roles } from '../common/auth/roles.decorator.js';
import { RolesGuard } from '../common/auth/roles.guard.js';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe.js';
import { CreateGradeDto } from './dto/create-grade.dto.js';
import { GradesService } from './grades.service.js';

// JwtAuthGuard has already checked the authorization header when a method here runs.
@Controller('grades')
@UseGuards(JwtAuthGuard, RolesGuard)
export class GradesController {
  constructor(private readonly grades: GradesService) {}

  @Post()
  @Roles('admin', 'teacher')
  create(
    @Body() dto: CreateGradeDto,
    @CurrentUser() user: AuthUser,
    @Headers('authorization') authorization: string,
  ) {
    return this.grades.create(dto, user, authorization);
  }

  // The 200 newest grades, for the teacher's page.
  @Get()
  @Roles('admin', 'teacher')
  findAll() {
    return this.grades.findAll();
  }

  // children-service decides whether this child belongs to the parent who asks.
  @Get('child/:childId')
  @Roles('admin', 'teacher', 'parent')
  findByChild(
    @Param('childId', ParseObjectIdPipe) childId: string,
    @Headers('authorization') authorization: string,
  ) {
    return this.grades.findByChild(childId, authorization);
  }

  @Delete(':id')
  @Roles('admin', 'teacher')
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.grades.remove(id);
  }
}
