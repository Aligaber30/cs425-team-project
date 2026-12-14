import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ChildDocument = HydratedDocument<Child>;

// Same fields as the old app's models/child.js, with two changes:
// - the old `id` field (the QR text) is now `code`, so it is not confused with Mongo's `_id`;
// - `parentId` is a plain string, not a reference to a User document, because users
//   live in the auth-service's own database and a service never reads another's data.
@Schema({ timestamps: true })
export class Child {
  @Prop({ required: true, unique: true, trim: true })
  code: string;

  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, min: 1, max: 6 })
  age: number;

  @Prop({ required: true, index: true })
  parentId: string;

  @Prop({ required: true, trim: true, index: true })
  classroom: string;

  @Prop({ default: '' })
  photoUrl: string;
}

export const ChildSchema = SchemaFactory.createForClass(Child);
