import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type NapDocument = HydratedDocument<Nap>;

export const NAP_QUALITIES = ['restful', 'restless', 'short'] as const;
export type NapQuality = (typeof NAP_QUALITIES)[number];

// One nap of one child. A nap starts when the teacher puts the child to sleep
// (endedAt is null: "sleeping now") and ends when the child wakes up.
// childId is the child's _id in children-service (a plain string: children live in another
// service's database).
@Schema({ timestamps: true })
export class Nap {
  @Prop({ required: true, trim: true, index: true })
  childId: string;

  @Prop({ required: true })
  startedAt: Date;

  @Prop({ type: Date, default: null })
  endedAt: Date | null;

  // How the nap went, filled in when it ends.
  @Prop({ type: String, enum: [...NAP_QUALITIES, null], default: null })
  quality: NapQuality | null;

  @Prop({ default: '', trim: true, maxlength: 500 })
  notes: string;

  // Name of the teacher who logged it (from the login token).
  @Prop({ required: true, trim: true })
  recordedBy: string;

  // Deleting a nap only sets this time (it changes updatedAt too). The parent's page asks "what changed since
  // my last answer?", so a deleted nap is sent once more with deletedAt set and the page can remove it.
  // Every other read leaves deleted naps out.
  @Prop({ type: Date, default: null })
  deletedAt: Date | null;
}

export const NapSchema = SchemaFactory.createForClass(Nap);

NapSchema.index({ childId: 1, startedAt: -1 });
