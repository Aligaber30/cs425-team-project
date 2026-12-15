import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { LessonsController } from './lessons.controller.js';
import { LessonsService } from './lessons.service.js';
import { Lesson, LessonSchema } from './schemas/lesson.schema.js';

@Module({
  imports: [MongooseModule.forFeature([{ name: Lesson.name, schema: LessonSchema }])],
  controllers: [LessonsController],
  providers: [LessonsService],
})
export class LessonsModule {}
