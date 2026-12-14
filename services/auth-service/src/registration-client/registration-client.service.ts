import { HttpService } from '@nestjs/axios';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';

export type RegistrationStatus = 'pending' | 'rejected' | null;

// Talks to registration-service over HTTP (shared secret in "x-internal-key").
// Used only at login, to explain why a person without an account cannot log in yet.
@Injectable()
export class RegistrationClient {
  private readonly logger = new Logger('RegistrationClient');

  constructor(
    private readonly http: HttpService,
    private readonly config: ConfigService,
  ) {}

  // If registration-service cannot be reached we say "no request" and the caller shows the normal wrong-password answer.
  async statusFor(email: string): Promise<RegistrationStatus> {
    try {
      const base = this.config.getOrThrow<string>('REGISTRATION_SERVICE_URL').replace(/\/$/, '');
      const res = await firstValueFrom(
        this.http.get<{ status: RegistrationStatus }>(`${base}/internal/registrations/status`, {
          params: { email },
          headers: { 'x-internal-key': this.config.getOrThrow<string>('INTERNAL_API_KEY') },
        }),
      );
      return res.data.status;
    } catch (err) {
      this.logger.warn(`registration-service not available: ${(err as Error).message}`);
      return null;
    }
  }
}
