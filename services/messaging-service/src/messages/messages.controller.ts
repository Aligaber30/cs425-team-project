import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthHeader } from '../common/auth/auth-header.decorator.js';
import { CurrentUser } from '../common/auth/current-user.decorator.js';
import { JwtAuthGuard, type AuthUser } from '../common/auth/jwt-auth.guard.js';
import { Roles } from '../common/auth/roles.decorator.js';
import { RolesGuard } from '../common/auth/roles.guard.js';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe.js';
import { ListMessagesQuery } from './dto/list-messages.query.js';
import { SendMessageDto } from './dto/send-message.dto.js';
import { MessagesService } from './messages.service.js';

// Every route needs a login token (401 without one) and one of the listed roles (403 otherwise).
// Which child a user may open is decided in ConversationAccess, with children-service and users-service.
// The caller's Authorization header is passed on to those services, so they apply their own rules too.
@ApiTags('messages')
@ApiBearerAuth()
@Controller('messages')
@UseGuards(JwtAuthGuard, RolesGuard)
export class MessagesController {
  constructor(private readonly messages: MessagesService) {}

  @Get('threads')
  @Roles('parent', 'teacher', 'admin')
  @ApiOperation({ summary: "My conversations: a parent's children, a teacher's class, or every conversation for an admin" })
  threads(@CurrentUser() user: AuthUser, @AuthHeader() authorization?: string) {
    return this.messages.threads(user, authorization);
  }

  @Get('unread')
  @Roles('parent', 'teacher')
  @ApiOperation({ summary: 'How many messages I have not read yet' })
  unread(@CurrentUser() user: AuthUser, @AuthHeader() authorization?: string) {
    return this.messages.unreadTotal(user, authorization);
  }

  @Get('child/:childId')
  @Roles('parent', 'teacher', 'admin')
  @ApiOperation({ summary: "A page of one child's messages, oldest first (use ?before= to load older ones)" })
  list(
    @Param('childId', ParseObjectIdPipe) childId: string,
    @Query() query: ListMessagesQuery,
    @CurrentUser() user: AuthUser,
    @AuthHeader() authorization?: string,
  ) {
    return this.messages.list(user, childId, query, authorization);
  }

  @Post('child/:childId')
  @Roles('parent', 'teacher')
  @ApiOperation({ summary: "Send a message in the child's conversation" })
  send(
    @Param('childId', ParseObjectIdPipe) childId: string,
    @Body() dto: SendMessageDto,
    @CurrentUser() user: AuthUser,
    @AuthHeader() authorization?: string,
  ) {
    return this.messages.send(user, childId, dto, authorization);
  }

  @Patch('child/:childId/read')
  @Roles('parent', 'teacher')
  @ApiOperation({ summary: 'Mark the conversation as read for me' })
  markRead(
    @Param('childId', ParseObjectIdPipe) childId: string,
    @CurrentUser() user: AuthUser,
    @AuthHeader() authorization?: string,
  ) {
    return this.messages.markRead(user, childId, authorization);
  }
}
