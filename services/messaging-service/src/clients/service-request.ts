import {
  BadGatewayException,
  ForbiddenException,
  HttpException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

export interface ServiceCall {
  /** Name used in messages and logs, for example "children-service". */
  service: string;
  url: string;
  /** The caller's own "Bearer ..." header, passed on so the other service applies its own rules. */
  authorization?: string;
  timeoutMs: number;
  /** What to tell the user for a 404, for example "Child not found". */
  notFound: string;
  /** What to tell the user for a 403. When left out, the other service's own sentence is passed on. */
  forbidden?: string;
}

const logger = new Logger('ServiceRequest');

// GET a teammate's service and turn every way it can go wrong into a clear answer for our caller:
//   no answer in time -> 503, 401 -> 401, 403 -> 403, 404 -> 404, any other error -> 502.
// Without an answer we cannot know whose child it is, so nothing is shown or saved (fail closed).
export async function getJson<T>(call: ServiceCall): Promise<T> {
  let res: Response;
  try {
    res = await fetch(call.url, {
      headers: call.authorization ? { Authorization: call.authorization } : {},
      signal: AbortSignal.timeout(call.timeoutMs),
    });
  } catch (err) {
    logger.warn(`${call.service} did not answer ${call.url}: ${(err as Error).message}`);
    throw new ServiceUnavailableException(
      `${call.service} is not reachable right now. Please try again in a moment.`,
    );
  }
  const body = (await res.json().catch(() => null)) as unknown;
  if (res.ok) return body as T;
  throw toHttpError(call, res.status, (body as { message?: unknown } | null)?.message);
}

export function toHttpError(call: ServiceCall, status: number, theirMessage: unknown): HttpException {
  if (status === 401) return new UnauthorizedException('Your login has expired, please log in again');
  if (status === 403) {
    const passOn = typeof theirMessage === 'string' && theirMessage ? theirMessage : 'You do not have access to this';
    return new ForbiddenException(call.forbidden ?? passOn);
  }
  if (status === 404) return new NotFoundException(call.notFound);
  logger.warn(`${call.service} answered ${status} for ${call.url}`);
  return new BadGatewayException(`${call.service} answered with an error. Please try again in a moment.`);
}
