import { PartialType } from '@nestjs/mapped-types';
import { CreateLessonDto } from './create-lesson.dto.js';

// Every field becomes optional, with the same rules when it is sent.
export class UpdateLessonDto extends PartialType(CreateLessonDto) {}
