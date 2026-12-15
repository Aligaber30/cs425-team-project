import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { MEAL_TYPES, type MealType } from '../schemas/meal.schema.js';

// Reads an optional "?mealType=lunch" query, so a teacher can ask "show me only today's lunches"
// and a parent's page can show one kind of meal. Not sent: no filter. Anything that is not
// breakfast, lunch or snack is a 400 that lists the accepted values.
@Injectable()
export class MealTypePipe implements PipeTransform<string | undefined, MealType | undefined> {
  transform(value: string | undefined, metadata: ArgumentMetadata): MealType | undefined {
    if (value === undefined || value === '') return undefined;
    const wanted = value.toLowerCase() as MealType;
    if (!MEAL_TYPES.includes(wanted)) {
      throw new BadRequestException(`${metadata.data ?? 'mealType'} must be ${MEAL_TYPES.join(', ')}, got "${value}"`);
    }
    return wanted;
  }
}
