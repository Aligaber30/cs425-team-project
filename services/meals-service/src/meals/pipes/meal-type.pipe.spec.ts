import { BadRequestException } from '@nestjs/common';
import { MealTypePipe } from './meal-type.pipe.js';

const query = { type: 'query' as const, data: 'mealType' };

describe('MealTypePipe', () => {
  const pipe = new MealTypePipe();

  it.each(['breakfast', 'lunch', 'snack'])('accepts %s', (type) => {
    expect(pipe.transform(type, query)).toBe(type);
  });

  it('is not case sensitive', () => {
    expect(pipe.transform('LUNCH', query)).toBe('lunch');
  });

  it('no value means no filter', () => {
    expect(pipe.transform(undefined, query)).toBeUndefined();
    expect(pipe.transform('', query)).toBeUndefined();
  });

  it('rejects anything else and lists what is accepted', () => {
    expect(() => pipe.transform('dinner', query)).toThrow(new BadRequestException('mealType must be breakfast, lunch, snack, got "dinner"'));
  });
});
