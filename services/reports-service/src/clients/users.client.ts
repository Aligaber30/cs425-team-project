import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getJson } from './service-request.js';

const DEFAULT_TIMEOUT_MS = 5000;

// Integration with Shahd's users-service. The login token holds no class, so a teacher's own class
// is read from their user record (users-service lets every user read their own record).
@Injectable()
export class UsersClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(config: ConfigService) {
    this.baseUrl = (config.get<string>('USERS_SERVICE_URL') ?? 'http://localhost:4002').replace(/\/+$/, '');
    this.timeoutMs = Number(config.get('USERS_SERVICE_TIMEOUT_MS')) || DEFAULT_TIMEOUT_MS;
  }

  /** The class of this user ("" when they have none). */
  async classroomOf(userId: string, authorization?: string): Promise<string> {
    const user = await getJson<{ classroom?: string }>({
      service: 'users-service',
      url: `${this.baseUrl}/users/${encodeURIComponent(userId)}`,
      authorization,
      timeoutMs: this.timeoutMs,
      notFound: 'Your account was not found',
    });
    return (user.classroom ?? '').trim();
  }
}
