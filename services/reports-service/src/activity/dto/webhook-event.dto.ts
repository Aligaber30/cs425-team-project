import { IsIn, IsISO8601, IsObject, IsString, Matches, MaxLength } from 'class-validator';

// The envelope of every event messaging-service sends: { id, type, createdAt, data }.
export class WebhookEventDto {
  /** The event id. It stays the same when messaging-service retries. */
  @IsString()
  @Matches(/^evt_[0-9a-f]{24}$/, { message: 'id must look like evt_ followed by 24 hex characters' })
  id: string;

  /** message.created, conversation.read or ping. Other types are accepted and ignored. */
  @IsString()
  @MaxLength(50)
  type: string;

  @IsISO8601()
  createdAt: string;

  @IsObject()
  data: Record<string, unknown>;
}

// data of a message.created event, checked by MessageActivityService (the envelope is checked first).
export class MessageCreatedData {
  @IsString()
  @Matches(/^[0-9a-f]{24}$/, { message: 'data.childId must be a MongoDB id' })
  childId: string;

  @IsString()
  @MaxLength(200)
  childName: string;

  @IsString()
  @MaxLength(100)
  classroom: string;

  @IsIn(['parent', 'teacher'])
  senderRole: 'parent' | 'teacher';

  @IsISO8601()
  sentAt: string;
}
