import { PartialType } from '@nestjs/mapped-types';
import { OmitType } from '@nestjs/mapped-types';
import { CreateMealDto } from './create-meal.dto.js';

// Body of PATCH /meals/:id. Any field may be sent; the child cannot be changed.
export class UpdateMealDto extends PartialType(OmitType(CreateMealDto, ['childId'] as const)) {}
