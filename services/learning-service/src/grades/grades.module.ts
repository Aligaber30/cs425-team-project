import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ChildrenClient } from '../children-client/children.client.js';
import { GradesController } from './grades.controller.js';
import { GradesService } from './grades.service.js';
import { Grade, GradeSchema } from './schemas/grade.schema.js';

@Module({
  imports: [MongooseModule.forFeature([{ name: Grade.name, schema: GradeSchema }])],
  controllers: [GradesController],
  providers: [GradesService, ChildrenClient],
})
export class GradesModule {}
