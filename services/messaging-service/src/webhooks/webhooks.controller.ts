import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../common/auth/current-user.decorator.js';
import { JwtAuthGuard, type AuthUser } from '../common/auth/jwt-auth.guard.js';
import { Roles } from '../common/auth/roles.decorator.js';
import { RolesGuard } from '../common/auth/roles.guard.js';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe.js';
import { CreateWebhookDto, ListDeliveriesQuery, UpdateWebhookDto } from './dto/webhook.dto.js';
import { WebhooksService } from './webhooks.service.js';

// The admin manages who gets told about chat events. Under /messages so the gateway already forwards it.
// Every route needs a login token (401) and the admin role (403).
@ApiTags('webhooks')
@ApiBearerAuth()
@Controller('messages/webhooks')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('admin')
export class WebhooksController {
  constructor(private readonly webhooks: WebhooksService) {}

  @Get()
  @ApiOperation({ summary: 'Admins only. Every webhook (the secret only as a hint)' })
  list() {
    return this.webhooks.list();
  }

  @Post()
  @ApiOperation({ summary: 'Admins only. Add a webhook. The answer is the only time the full secret is shown' })
  create(@Body() dto: CreateWebhookDto, @CurrentUser() user: AuthUser) {
    return this.webhooks.create(user, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Admins only. Change the address, the events or the note, or switch it on or off' })
  update(@Param('id', ParseObjectIdPipe) id: string, @Body() dto: UpdateWebhookDto) {
    return this.webhooks.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Admins only. Delete a webhook and its deliveries log' })
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.webhooks.remove(id);
  }

  @Post(':id/ping')
  @ApiOperation({ summary: 'Admins only. Send a test "ping" event now' })
  ping(@Param('id', ParseObjectIdPipe) id: string) {
    return this.webhooks.ping(id);
  }

  @Get(':id/deliveries')
  @ApiOperation({ summary: 'Admins only. The newest deliveries of a webhook, with every try' })
  deliveries(@Param('id', ParseObjectIdPipe) id: string, @Query() query: ListDeliveriesQuery) {
    return this.webhooks.deliveriesOf(id, query.limit);
  }

  @Post('deliveries/:deliveryId/redeliver')
  @ApiOperation({ summary: 'Admins only. Send a failed delivery again (same event id, 4 new tries)' })
  redeliver(@Param('deliveryId', ParseObjectIdPipe) deliveryId: string) {
    return this.webhooks.redeliver(deliveryId);
  }
}
