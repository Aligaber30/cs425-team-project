import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export const DEFAULT_USERS_TIMEOUT_MS = 5000;

// What users-service returns for GET /users/:id (the parts this service needs).
interface UserSummary {
  id: string;
  role: string;
  name?: string;
}

// Talks to Shahd's users-service over HTTP.
// Used when an admin adds a child or changes a child's parent: the parentId must be a real
// account with the role "parent", otherwise the child would belong to nobody (or to a teacher).
//
// The admin's own login token is passed on, so users-service applies its normal rules
// (an admin may read any account). If USERS_SERVICE_URL is not set the check is switched off,
// so children-service still works on its own (the same rule users-service uses for its call to us).
@Injectable()
export class UsersClient {
  private readonly logger = new Logger('UsersClient');

  constructor(private readonly config: ConfigService) {}

  isEnabled(): boolean {
    return !!this.config.get<string>('USERS_SERVICE_URL');
  }

  // Resolves when parentId is a parent account; throws an HTTP error otherwise.
  async assertParent(parentId: string, authorization?: string): Promise<void> {
    if (!this.isEnabled()) return;
    const base = (this.config.get<string>('USERS_SERVICE_URL') ?? '').replace(/\/$/, '');
    let res: Response;
    try {
      res = await fetch(`${base}/users/${encodeURIComponent(parentId)}`, {
        headers: authorization ? { Authorization: authorization } : {},
        signal: AbortSignal.timeout(usersTimeoutMs(this.config.get<string>('USERS_SERVICE_TIMEOUT_MS'))),
      });
    } catch (err) {
      // No answer at all: users-service is down, unreachable or too slow.
      this.logger.warn(`could not check parent ${parentId}: ${(err as Error).message}`);
      throw new ServiceUnavailableException(
        'Could not check the parent right now (users-service is not reachable). Try again in a moment.',
      );
    }
    if (res.ok) {
      const user = (await res.json().catch(() => null)) as UserSummary | null;
      if (user?.role === 'parent') return;
      throw new BadRequestException(
        `parentId ${parentId} is ${user?.role ? `a ${user.role} account` : 'not an account'}, not a parent`,
      );
    }
    throw toHttpError(res.status, await messageOf(res), parentId);
  }
}

export function usersTimeoutMs(value: string | undefined): number {
  const ms = Number(value);
  return Number.isInteger(ms) && ms > 0 ? ms : DEFAULT_USERS_TIMEOUT_MS;
}

async function messageOf(res: Response): Promise<string | undefined> {
  const body = (await res.json().catch(() => null)) as { message?: unknown } | null;
  return typeof body?.message === 'string' ? body.message : undefined;
}

// Turns users-service's answer into the error this service gives its caller.
function toHttpError(status: number, message: string | undefined, parentId: string): HttpException {
  // 404: no such account. 400: users-service's id check failed (parentId is not an account id at all).
  if (status === 404 || status === 400) {
    return new BadRequestException(`No parent account with id ${parentId}`);
  }
  if (status === 401) return new UnauthorizedException(message ?? 'Please log in first');
  if (status === 403) return new ForbiddenException(message ?? 'Not allowed to read this account');
  return new BadGatewayException('users-service answered with an error');
}
