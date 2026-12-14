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

export interface NewUser {
  name: string;
  email: string;
  passwordHash: string;
  role: 'parent' | 'teacher';
  classroom?: string;
}

// Talks to users-service over HTTP. auth-service never touches the users database itself.
// Every call carries the shared secret in "x-internal-key".
@Injectable()
export class UsersClient {
  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
  ) {}

  async exists(email: string): Promise<boolean> {
    const res = await this.call<{ exists: boolean }>(() =>
      this.http.get(this.url('exists'), { params: { email }, headers: this.headers() }),
    );
    return res.exists;
  }

  async verify(email: string, password: string): Promise<PublicUser> {
    const res = await this.call<{ user: PublicUser }>(() =>
      this.http.post(this.url('verify'), { email, password }, { headers: this.headers() }),
    );
    return res.user;
  }

  create(user: NewUser): Promise<PublicUser> {
    return this.call<PublicUser>(() => this.http.post(this.url(), user, { headers: this.headers() }));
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
