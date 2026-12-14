import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import type { Role } from '../../common/roles.decorator';

export type UserDocument = HydratedDocument<User>;

// The password is stored only as a bcrypt hash and is removed whenever a user is sent out.
@Schema({
  timestamps: true,
  toJSON: {
    transform: (_doc, ret: Record<string, unknown>) => {
      ret.id = String(ret._id);
      delete ret._id;
      delete ret.__v;
      delete ret.passwordHash;
      return ret;
    },
  },
})
export class User {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true })
  passwordHash: string;

  @Prop({ type: String, required: true, enum: ['parent', 'teacher', 'admin'] })
  role: Role;

  // Only teachers have a classroom.
  @Prop({ default: '' })
  classroom: string;
}

export const UserSchema = SchemaFactory.createForClass(User);
