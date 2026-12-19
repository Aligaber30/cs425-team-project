import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { Trim } from '../../common/trim.decorator.js';
import { MESSAGE_MAX_LENGTH } from '../schemas/message.schema.js';

// Body of POST /messages/child/:childId. Who sends it comes from the login token, never from the body.
export class SendMessageDto {
  /** The message, 1 to 1000 characters. Spaces around it are removed first, so "   " is refused. */
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please write a message' })
  @MaxLength(MESSAGE_MAX_LENGTH, { message: `A message can be at most ${MESSAGE_MAX_LENGTH} characters` })
  text: string;
}
