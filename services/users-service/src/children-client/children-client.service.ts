import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// Talks to Hala's children-service over HTTP.
// Used when an admin deletes a parent: a parent who still has children in the nursery must not disappear,
// because those children would be left without a parent.
//
// We forward the admin's own login token, so children-service applies its normal rules
// (an admin may list the children of any parent).
// If CHILDREN_SERVICE_URL is not set the check is switched off, so users-service still works on its own.
@Injectable()
export class ChildrenClient {
  private readonly logger = new Logger('ChildrenClient');

  constructor(private readonly config: ConfigService) {}

  isEnabled(): boolean {
    return !!this.config.get<string>('CHILDREN_SERVICE_URL');
  }

  // How many children this parent has. Throws 503 when children-service cannot answer,
  // because deleting a parent without knowing is worse than waiting.
  async countForParent(parentId: string, authorization?: string): Promise<number> {
    const base = (this.config.get<string>('CHILDREN_SERVICE_URL') ?? '').replace(/\/$/, '');
    const timeoutMs = Number(this.config.get('CHILDREN_SERVICE_TIMEOUT_MS') ?? 5000);
    try {
      const res = await fetch(`${base}/children/parent/${encodeURIComponent(parentId)}`, {
        headers: authorization ? { Authorization: authorization } : {},
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`children-service answered ${res.status}`);
      const body: unknown = await res.json();
      if (!Array.isArray(body)) throw new Error('children-service sent something that is not a list');
      return body.length;
    } catch (err) {
      this.logger.warn(`could not check the children of ${parentId}: ${(err as Error).message}`);
      throw new ServiceUnavailableException(
        'Could not check this parent\'s children right now (children-service is not reachable). Try again in a moment.',
      );
    }
  }
}
