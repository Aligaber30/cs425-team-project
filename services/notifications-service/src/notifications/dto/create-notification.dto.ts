import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';
import {
  NOTIFICATION_KINDS,
  type NotificationKind,
} from '../schemas/notification.schema';

// Sent by registration-service (never by the browser) when a sign-up request changes.
export class CreateNotificationDto {
  @ApiProperty({ enum: NOTIFICATION_KINDS })
  @IsIn(NOTIFICATION_KINDS, {
    message: `kind must be one of: ${NOTIFICATION_KINDS.join(', ')}`,
  })
  kind: NotificationKind;

  @ApiProperty({ example: 'New parent sign-up: Mona' })
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title: string;

  @ApiProperty({
    description: 'The sign-up request (without the password hash)',
  })
  @IsObject()
  request: Record<string, unknown>;

  @ApiPropertyOptional({
    description: 'Id of the account created when a request is approved',
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  userId?: string;
}
