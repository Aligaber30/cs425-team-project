import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsNotEmpty, IsOptional, IsString, Max, Min, MaxLength, MinLength } from 'class-validator';
import { Trim } from '../../common/trim.decorator.js';
import { BODY_MAX_LENGTH, TITLE_MAX_LENGTH } from '../schemas/announcement.schema.js';

// Body of POST /announcements. The author comes from the login token, never from the body.
export class CreateAnnouncementDto {
  /** A short headline, 3 to 120 characters. */
  @Trim()
  @IsString()
  @MinLength(3, { message: 'The title must be at least 3 characters' })
  @MaxLength(TITLE_MAX_LENGTH, { message: `The title can be at most ${TITLE_MAX_LENGTH} characters` })
  title: string;

  /** The announcement itself, up to 2000 characters. */
  @Trim()
  @IsString()
  @IsNotEmpty({ message: 'Please write the announcement' })
  @MaxLength(BODY_MAX_LENGTH, { message: `The announcement can be at most ${BODY_MAX_LENGTH} characters` })
  body: string;

  /** Keep it at the top of the list. Default: false. */
  @IsOptional()
  @IsBoolean()
  pinned?: boolean;
}

// Body of PATCH /announcements/:id: the same fields and rules, each one optional.
export class UpdateAnnouncementDto extends PartialType(CreateAnnouncementDto) {}

export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 50;

// Query of GET /announcements.
export class ListAnnouncementsQuery {
  /** How many to return, 1 to 50 (default 20). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_LIMIT)
  limit?: number;
}
