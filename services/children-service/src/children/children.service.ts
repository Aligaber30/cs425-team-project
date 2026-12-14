import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateChildDto } from './dto/create-child.dto.js';
import { UpdateChildDto } from './dto/update-child.dto.js';
import { Child, ChildDocument } from './schemas/child.schema.js';

// MongoDB answers with error code 11000 when a unique index (here: code) is broken.
function isDuplicateKeyError(error: unknown): boolean {
  return (error as { code?: number } | null)?.code === 11000;
}

@Injectable()
export class ChildrenService {
  constructor(
    @InjectModel(Child.name) private readonly childModel: Model<Child>,
  ) {}

  async create(dto: CreateChildDto): Promise<ChildDocument> {
    try {
      return await this.childModel.create(dto);
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException(
          `A child with code ${dto.code} already exists`,
        );
      }
      throw error;
    }
  }

  findAll(): Promise<ChildDocument[]> {
    return this.childModel.find().exec();
  }

  async findOne(id: string): Promise<ChildDocument> {
    const child = await this.childModel.findById(id).exec();
    if (!child) throw new NotFoundException('Child not found');
    return child;
  }

  async findByCode(code: string): Promise<ChildDocument> {
    const child = await this.childModel.findOne({ code }).exec();
    if (!child) {
      throw new NotFoundException(`No child with code ${code}`);
    }
    return child;
  }

  findByClassroom(classroom: string): Promise<ChildDocument[]> {
    return this.childModel.find({ classroom }).exec();
  }

  findByParent(parentId: string): Promise<ChildDocument[]> {
    return this.childModel.find({ parentId }).exec();
  }

  async update(id: string, dto: UpdateChildDto): Promise<ChildDocument> {
    try {
      const child = await this.childModel
        .findByIdAndUpdate(id, dto, {
          returnDocument: 'after',
          runValidators: true,
        })
        .exec();
      if (!child) throw new NotFoundException('Child not found');
      return child;
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new ConflictException(
          `A child with code ${dto.code} already exists`,
        );
      }
      throw error;
    }
  }

  async remove(id: string): Promise<ChildDocument> {
    const child = await this.childModel.findByIdAndDelete(id).exec();
    if (!child) throw new NotFoundException('Child not found');
    return child;
  }
}
