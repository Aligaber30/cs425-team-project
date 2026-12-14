import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/current-user.decorator';
import { JwtAuthGuard, type AuthUser } from '../common/jwt-auth.guard';
import { ParseObjectIdPipe } from '../common/parse-object-id.pipe';
import { Roles, type Role } from '../common/roles.decorator';
import { RolesGuard } from '../common/roles.guard';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

const ROLES: Role[] = ['parent', 'teacher', 'admin'];

function checkRole(role?: string): Role | undefined {
  if (role === undefined) return undefined;
  if (!ROLES.includes(role as Role)) throw new BadRequestException(`role must be one of: ${ROLES.join(', ')}`);
  return role as Role;
}

// Everything here needs a login. Admins can manage all accounts;
// parents and teachers can only read and update themselves.
@ApiTags('users')
@ApiBearerAuth()
@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post()
  @Roles('admin')
  create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }

  @Get()
  @Roles('admin')
  findAll(@Query('role') role?: string) {
    return this.users.findAll(checkRole(role));
  }

  @Get('role/:role')
  @Roles('admin')
  findByRole(@Param('role') role: string) {
    return this.users.findAll(checkRole(role));
  }

  @Get(':id')
  findOne(@Param('id', ParseObjectIdPipe) id: string, @CurrentUser() actor: AuthUser) {
    this.onlyAdminOrSelf(actor, id);
    return this.users.findById(id);
  }

  @Patch(':id')
  update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateUserDto, @CurrentUser() actor: AuthUser) {
    this.onlyAdminOrSelf(actor, id);
    return this.users.update(id, dto, actor);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(204)
  async remove(@Param('id', ParseObjectIdPipe) id: string, @Headers('authorization') authorization?: string) {
    await this.users.remove(id, authorization);
  }

  private onlyAdminOrSelf(user: AuthUser, id: string) {
    if (user.role !== 'admin' && user.sub !== id) {
      throw new ForbiddenException('You can only see or change your own account');
    }
  }
}
