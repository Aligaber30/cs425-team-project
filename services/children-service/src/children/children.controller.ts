import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe.js';
import { ChildrenService } from './children.service.js';
import { CreateChildDto } from './dto/create-child.dto.js';
import { UpdateChildDto } from './dto/update-child.dto.js';

// List routes return a plain array; single-child routes return the child itself.
// The fixed paths (code/, classroom/, parent/) are declared before /:id so they
// can never be mistaken for an id.
@Controller('children')
export class ChildrenController {
  constructor(private readonly childrenService: ChildrenService) {}

  @Post()
  create(@Body() dto: CreateChildDto) {
    return this.childrenService.create(dto);
  }

  @Get()
  findAll() {
    return this.childrenService.findAll();
  }

  // Used by attendance-service when a QR code is scanned.
  @Get('code/:code')
  findByCode(@Param('code') code: string) {
    return this.childrenService.findByCode(code);
  }

  @Get('classroom/:classroom')
  findByClassroom(@Param('classroom') classroom: string) {
    return this.childrenService.findByClassroom(classroom);
  }

  @Get('parent/:parentId')
  findByParent(@Param('parentId') parentId: string) {
    return this.childrenService.findByParent(parentId);
  }

  // ParseObjectIdPipe answers 400 for a malformed id before the database is queried.
  @Get(':id')
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.childrenService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateChildDto,
  ) {
    return this.childrenService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.childrenService.remove(id);
  }
}
