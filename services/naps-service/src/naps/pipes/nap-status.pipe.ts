import { ArgumentMetadata, BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

export const NAP_STATUSES = ['sleeping', 'finished'] as const;
export type NapStatus = (typeof NAP_STATUSES)[number];

// Reads an optional "?status=sleeping" query: "sleeping" is a nap that has not ended yet (who is asleep
// right now), "finished" is a nap with an end time. Not sent: both kinds. Anything else is a 400.
@Injectable()
export class NapStatusPipe implements PipeTransform<string | undefined, NapStatus | undefined> {
  transform(value: string | undefined, metadata: ArgumentMetadata): NapStatus | undefined {
    if (value === undefined || value === '') return undefined;
    const wanted = value.toLowerCase() as NapStatus;
    if (!NAP_STATUSES.includes(wanted)) {
      throw new BadRequestException(`${metadata.data ?? 'status'} must be ${NAP_STATUSES.join(' or ')}, got "${value}"`);
    }
    return wanted;
  }
}
