import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../common/auth/current-user.decorator.js';
import { JwtAuthGuard, type AuthUser } from '../common/auth/jwt-auth.guard.js';
import { Roles } from '../common/auth/roles.decorator.js';
import { RolesGuard } from '../common/auth/roles.guard.js';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe.js';
import { assertCanReadChild, assertCanReadParent } from './child-access.js';
import { ChildrenService } from './children.service.js';
import { CreateChildDto } from './dto/create-child.dto.js';
import { UpdateChildDto } from './dto/update-child.dto.js';
import { UsersClient } from '../users-client/users.client.js';

// Every route needs a valid login token (401 without one) and one of the listed
// roles (403 otherwise):
//   admin   - everything
//   teacher - read children in any class
//   parent  - read only their own children (child.parentId === token sub)
//
// Adding a child, or changing a child's parent, first asks users-service (Shahd) that the
// parentId is a real parent account, passing the admin's token on (400 if it is not).
//
// List routes return a plain array; single-child routes return the child itself.
// The fixed paths (code/, classroom/, parent/) are declared before /:id so they
// can never be mistaken for an id.
@Controller('children')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ChildrenController {
  constructor(
    private readonly childrenService: ChildrenService,
    private readonly usersClient: UsersClient,
  ) {}

  @Post()
  @Roles('admin')
  async create(
    @Body() dto: CreateChildDto,
    @Headers('authorization') authorization?: string,
  ) {
    await this.usersClient.assertParent(dto.parentId, authorization);
    return this.childrenService.create(dto);
  }

  @Get()
  @Roles('admin', 'teacher')
  findAll() {
    return this.childrenService.findAll();
  }

  // Used by attendance-service when a teacher scans a QR code.
  @Get('code/:code')
  @Roles('admin', 'teacher', 'parent')
  async findByCode(@Param('code') code: string, @CurrentUser() user: AuthUser) {
    const child = await this.childrenService.findByCode(code);
    assertCanReadChild(user, child);
    return child;
  }

  @Get('classroom/:classroom')
  @Roles('admin', 'teacher')
  findByClassroom(@Param('classroom') classroom: string) {
    return this.childrenService.findByClassroom(classroom);
  }

  @Get('parent/:parentId')
  @Roles('admin', 'teacher', 'parent')
  findByParent(
    @Param('parentId') parentId: string,
    @CurrentUser() user: AuthUser,
  ) {
    assertCanReadParent(user, parentId);
    return this.childrenService.findByParent(parentId);
  }

  // ParseObjectIdPipe answers 400 for a malformed id before the database is queried.
  @Get(':id')
  @Roles('admin', 'teacher', 'parent')
  async findOne(
    @Param('id', ParseObjectIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const child = await this.childrenService.findOne(id);
    assertCanReadChild(user, child);
    return child;
  }

  @Patch(':id')
  @Roles('admin')
  async update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateChildDto,
    @Headers('authorization') authorization?: string,
  ) {
    if (dto.parentId !== undefined) {
      await this.usersClient.assertParent(dto.parentId, authorization);
    }
    return this.childrenService.update(id, dto);
  }

  @Delete(':id')
  @Roles('admin')
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.childrenService.remove(id);
  }
}
