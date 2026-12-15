import { Type } from 'class-transformer';
import { IsDate, IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { MEAL_AMOUNTS, MEAL_TYPES, type MealAmount, type MealType } from '../schemas/meal.schema.js';

// Body of POST /meals. eatenAt is optional: no value means "now".
export class CreateMealDto {
  @IsString()
  @IsNotEmpty()
  childId: string;

  @IsIn(MEAL_TYPES, { message: 'mealType must be breakfast, lunch or snack' })
  mealType: MealType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  food: string;

  @IsIn(MEAL_AMOUNTS, { message: 'amount must be all, most, some or none' })
  amount: MealAmount;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate({ message: 'eatenAt must be a valid date' })
  eatenAt?: Date;
}
