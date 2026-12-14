import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type RegistrationRequestDocument = HydratedDocument<RegistrationRequest>;
export type RequestStatus = 'pending' | 'approved' | 'rejected';

// A sign-up waiting for an admin. The password is kept only as a bcrypt hash.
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
export class RegistrationRequest {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true })
  passwordHash: string;

  @Prop({ type: String, required: true, enum: ['parent', 'teacher'] })
  role: 'parent' | 'teacher';

  @Prop({ type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' })
  status: RequestStatus;

  @Prop({ default: '' })
  classroom: string;

  @Prop({ type: Date, default: null })
  reviewedAt: Date | null;

  // id of the admin who approved or rejected it
  @Prop({ type: String, default: null })
  reviewedBy: string | null;
}

export const RegistrationRequestSchema = SchemaFactory.createForClass(RegistrationRequest);
