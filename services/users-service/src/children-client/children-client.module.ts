import { Module } from '@nestjs/common';
import { ChildrenClient } from './children-client.service';

@Module({
  providers: [ChildrenClient],
  exports: [ChildrenClient],
})
export class ChildrenClientModule {}
