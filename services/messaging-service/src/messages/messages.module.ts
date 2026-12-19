import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ChildrenClient } from '../clients/children.client.js';
import { WebhooksModule } from '../webhooks/webhooks.module.js';
import { UsersClient } from '../clients/users.client.js';
import { ChatGateway } from './chat.gateway.js';
import { ConversationAccess } from './conversation-access.js';
import { MessagesController } from './messages.controller.js';
import { MessagesService } from './messages.service.js';
import { Conversation, ConversationSchema } from './schemas/conversation.schema.js';
import { Message, MessageSchema } from './schemas/message.schema.js';

@Module({
  imports: [
    WebhooksModule,
    MongooseModule.forFeature([
      { name: Conversation.name, schema: ConversationSchema },
      { name: Message.name, schema: MessageSchema },
    ]),
  ],
  controllers: [MessagesController],
  providers: [MessagesService, ConversationAccess, ChildrenClient, UsersClient, ChatGateway],
  exports: [MessagesService],
})
export class MessagesModule {}
