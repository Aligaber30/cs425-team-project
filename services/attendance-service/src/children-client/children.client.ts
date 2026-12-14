import { HttpService } from '@nestjs/axios';
import {
  BadGatewayException,
  BadRequestException,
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
//
// The caller's login token is passed on unchanged, so children-service applies its
// own rules too (for example a parent only ever gets their own children).
@Injectable()
export class ChildrenClient {
  constructor(private readonly http: HttpService) {}

  // GET {CHILDREN_SERVICE_URL}/children/code/:code  (the QR scan)
  findByCode(code: string, authorization?: string): Promise<ChildSummary> {
    return this.get(
      `/children/code/${encodeURIComponent(code)}`,
      authorization,
      `No child found for code "${code}"`,
    );
  }

  // GET {CHILDREN_SERVICE_URL}/children/:id  (used to check a parent's access)
  findById(id: string, authorization?: string): Promise<ChildSummary> {
    return this.get(`/children/${encodeURIComponent(id)}`, authorization, 'Child not found');
  }

  private async get(path: string, authorization: string | undefined, notFound: string) {
    try {
      const res = await firstValueFrom(
        this.http.get<ChildSummary>(path, {
          headers: authorization ? { Authorization: authorization } : {},
        }),
      );
      return res.data;
    } catch (err) {
      throw toHttpError(err, notFound);
    }
  }
}

// Turns children-service's answer into the error this service gives its caller.
function toHttpError(err: unknown, notFound: string): HttpException {
  if (!isAxiosError(err) || !err.response) {
    // No answer at all: children-service is down, unreachable or too slow.
    return new ServiceUnavailableException('children-service is not reachable');
  }
  const { status, data } = err.response as { status: number; data?: { message?: unknown } };
  const message = typeof data?.message === 'string' ? data.message : undefined;
  if (status === 404) return new NotFoundException(notFound);
  if (status === 400) return new BadRequestException(message ?? 'Invalid request');
  if (status === 401) return new UnauthorizedException(message ?? 'Please log in first');
  if (status === 403) {
    return new ForbiddenException(message ?? 'You do not have access to this child');
  }
  return new BadGatewayException('children-service answered with an error');
}
