import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type MealDocument = HydratedDocument<Meal>;

export const MEAL_TYPES = ['breakfast', 'lunch', 'snack'] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const MEAL_AMOUNTS = ['all', 'most', 'some', 'none'] as const;
export type MealAmount = (typeof MEAL_AMOUNTS)[number];

// What one child ate at one meal. childId is the child's _id in children-service
// (a plain string: children live in another service's database).
@Schema({ timestamps: true })
export class Meal {
  @Prop({ required: true, trim: true, index: true })
  childId: string;

  @Prop({ type: String, required: true, enum: MEAL_TYPES })
  mealType: MealType;

  @Prop({ required: true, trim: true, maxlength: 200 })
  food: string;

  @Prop({ type: String, required: true, enum: MEAL_AMOUNTS })
  amount: MealAmount;

  @Prop({ default: '', trim: true, maxlength: 500 })
  notes: string;

  // When the child ate (the teacher may log a meal a little later).
  @Prop({ required: true })
  eatenAt: Date;

  // Name of the teacher who logged it (from the login token).
  @Prop({ required: true, trim: true })
  recordedBy: string;

  // Deleting a meal only sets this time (it changes updatedAt too). The parent's page asks "what changed since
  // my last answer?", so a deleted meal is sent once more with deletedAt set and the page can remove it.
  // Every other read leaves deleted meals out.
  @Prop({ type: Date, default: null })
  deletedAt: Date | null;
}

export const MealSchema = SchemaFactory.createForClass(Meal);

// "This child's meals today" is the question the parent's page asks every few seconds.
MealSchema.index({ childId: 1, eatenAt: -1 });
