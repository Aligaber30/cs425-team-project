import { HttpService } from '@nestjs/axios';
import {
  BadGatewayException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { isAxiosError } from 'axios';
import { firstValueFrom } from 'rxjs';

// The part of a child that attendance-service needs from children-service.
export interface ChildSummary {
  _id: string;
  code: string;
  name: string;
  classroom: string;
  parentId: string;
}

// Talks to children-service over HTTP. This call between two services is the
// microservice communication the course asks for: attendance-service never reads
// children-service's database, it asks children-service instead.
@Injectable()
export class ChildrenClient {
  constructor(private readonly http: HttpService) {}

  // GET {CHILDREN_SERVICE_URL}/children/code/:code
  // The caller's login token is passed on unchanged, because children-service only
  // answers logged-in users (and checks their role itself).
  async findByCode(code: string, authorization?: string): Promise<ChildSummary> {
    try {
      const res = await firstValueFrom(
        this.http.get<ChildSummary>(`/children/code/${encodeURIComponent(code)}`, {
          headers: authorization ? { Authorization: authorization } : {},
        }),
      );
      return res.data;
    } catch (err) {
      throw toHttpError(err, code);
    }
  }
}

// Turns children-service's answer into the error this service gives its caller.
function toHttpError(err: unknown, code: string): HttpException {
  if (!isAxiosError(err) || !err.response) {
    // No answer at all: children-service is down, unreachable or too slow.
    return new ServiceUnavailableException('children-service is not reachable');
  }
  const { status, data } = err.response as { status: number; data?: { message?: unknown } };
  const message = typeof data?.message === 'string' ? data.message : undefined;
  if (status === 404) return new NotFoundException(`No child found for code "${code}"`);
  if (status === 401) return new UnauthorizedException(message ?? 'Please log in first');
  if (status === 403) {
    return new ForbiddenException(message ?? 'You do not have access to this child');
  }
  return new BadGatewayException('children-service answered with an error');
}
