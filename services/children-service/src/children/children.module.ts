import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ChildrenController } from './children.controller.js';
import { ChildrenService } from './children.service.js';
import { Child, ChildSchema } from './schemas/child.schema.js';
import { UsersClient } from '../users-client/users.client.js';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Child.name, schema: ChildSchema }]),
  ],
  controllers: [ChildrenController],
  providers: [ChildrenService, UsersClient],
})
export class ChildrenModule {}
