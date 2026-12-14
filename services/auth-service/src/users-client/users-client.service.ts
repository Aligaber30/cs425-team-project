import { HttpException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { isAxiosError, type AxiosResponse } from 'axios';
import { firstValueFrom, type Observable } from 'rxjs';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: 'parent' | 'teacher' | 'admin';
  classroom: string;
}

// Talks to users-service over HTTP. auth-service never touches the users database itself. It only asks to check a password.
// Every call carries the shared secret in "x-internal-key".
@Injectable()
export class UsersClient {
  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
  ) {}

  async verify(email: string, password: string): Promise<PublicUser> {
    const res = await this.call<{ user: PublicUser }>(() =>
      this.http.post(this.url('verify'), { email, password }, { headers: this.headers() }),
    );
    return res.user;
  }

  private url(path = ''): string {
    const base = this.config.getOrThrow<string>('USERS_SERVICE_URL').replace(/\/$/, '');
    return `${base}/internal/users${path ? `/${path}` : ''}`;
  }

  private headers() {
    return { 'x-internal-key': this.config.getOrThrow<string>('INTERNAL_API_KEY') };
  }

  // Passes users-service errors through with the same status and message,
  // and turns "cannot connect" into a clear 503.
  private async call<T>(request: () => Observable<AxiosResponse<T>>): Promise<T> {
    try {
      return (await firstValueFrom(request())).data;
    } catch (err) {
      if (isAxiosError(err) && err.response) {
        const message = (err.response.data as { message?: string } | undefined)?.message ?? 'users-service error';
        throw new HttpException(message, err.response.status);
      }
      throw new ServiceUnavailableException('The users service is not reachable right now');
    }
  }
}
