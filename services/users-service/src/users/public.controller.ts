import { Controller, Get, Header } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { UsersService } from './users.service';

// Information that is safe for everyone, with no login. The public "Our staff" page uses it.
// It returns ONLY a name and a classroom: never an email, an id or anything private.
@ApiTags('public (no login)')
@Controller('users/public')
export class PublicUsersController {
  constructor(private readonly users: UsersService) {}

  @Get('teachers')
  @ApiOperation({ summary: 'Teachers and their classrooms (names only, no contact details)' })
  @Header('Cache-Control', 'public, max-age=30')
  teachers() {
    return this.users.listPublicTeachers();
  }
}
