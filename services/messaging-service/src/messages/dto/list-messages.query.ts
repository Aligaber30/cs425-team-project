import { Type } from 'class-transformer';
import { IsDate, IsInt, IsOptional, Max, Min } from 'class-validator';

export const DEFAULT_PAGE_SIZE = 50;
export const MAX_PAGE_SIZE = 100;

// Query of GET /messages/child/:childId. Without "before" it gives the newest messages;
// with the createdAt of the oldest message on screen it gives the page before it.
export class ListMessagesQuery {
  /** Only messages written before this time (ISO date), for loading older messages. */
  @IsOptional()
  @Type(() => Date)
  @IsDate({ message: 'before must be a date, for example 2026-12-18T09:30:00.000Z' })
  before?: Date;

  /** How many messages, 1 to 100 (default 50). */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(MAX_PAGE_SIZE)
  limit?: number;
}
