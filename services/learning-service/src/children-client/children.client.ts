import {
  BadGatewayException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const DEFAULT_TIMEOUT_MS = 5000;

// Asks Hala's children-service about a child (the integration with a teammate's service).
// The caller's own login token is passed on, so children-service applies its own rule:
// staff may read every child, a parent only their own. Learning keeps no copy of that rule.
@Injectable()
export class ChildrenClient {
  private readonly logger = new Logger('ChildrenClient');
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(config: ConfigService) {
    this.baseUrl = config.getOrThrow<string>('CHILDREN_SERVICE_URL').replace(/\/+$/, '');
    this.timeoutMs = Number(config.get('CHILDREN_SERVICE_TIMEOUT_MS')) || DEFAULT_TIMEOUT_MS;
  }

  // Resolves when the child exists and the caller may see them; throws an HTTP error otherwise.
  async assertMayRead(childId: string, authorization: string): Promise<void> {
    let status: number;
    try {
      const res = await fetch(`${this.baseUrl}/children/${encodeURIComponent(childId)}`, {
        headers: { Authorization: authorization },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
      status = res.status;
      await res.body?.cancel();
    } catch (err) {
      // No answer at all. Without it we do not know whose child this is, so nothing is saved or shown.
      this.logger.warn(`could not check child ${childId}: ${(err as Error).message}`);
      throw new ServiceUnavailableException(
        'Could not check the child right now (children-service is not reachable). Try again in a moment.',
      );
    }
    if (status !== 200) throw toHttpError(status);
  }
}

function toHttpError(status: number): HttpException {
  if (status === 404) return new NotFoundException('Child not found');
  if (status === 403) return new ForbiddenException('You can only see your own children');
  if (status === 401) return new UnauthorizedException('Your login has expired, please log in again');
  return new BadGatewayException('children-service answered with an error');
}
