import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ChildrenClient } from '../children-client/children.client.js';
import type { AuthUser } from '../common/auth/jwt-auth.guard.js';
import { CreateGradeDto } from './dto/create-grade.dto.js';
import { Grade, GradeDocument } from './schemas/grade.schema.js';

const LIST_LIMIT = 200;

@Injectable()
export class GradesService {
  constructor(
    @InjectModel(Grade.name) private readonly grades: Model<Grade>,
    private readonly children: ChildrenClient,
  ) {}

  async create(dto: CreateGradeDto, teacher: AuthUser, authorization: string): Promise<GradeDocument> {
    await this.children.assertMayRead(dto.childId, authorization);
    return this.grades.create({ ...dto, teacherId: teacher.sub, teacherName: teacher.name });
  }

  findAll(): Promise<GradeDocument[]> {
    return this.grades.find().sort({ createdAt: -1 }).limit(LIST_LIMIT).exec();
  }

  async findByChild(childId: string, authorization: string): Promise<GradeDocument[]> {
    await this.children.assertMayRead(childId, authorization);
    return this.grades.find({ childId }).sort({ createdAt: -1 }).exec();
  }

  async remove(id: string): Promise<GradeDocument> {
    const grade = await this.grades.findByIdAndDelete(id).exec();
    if (!grade) throw new NotFoundException('Grade not found');
    return grade;
  }
}
