import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

// Talks to Hala's children-service over HTTP.
// When a parent's sign-up is approved, the admin should know whether that parent already has a child in the nursery.
// If not, the notification says "no child linked yet", so the admin can add the child next.
//
// We forward the admin's own login token, so children-service applies its normal rules
// (an admin may list the children of any parent).
// This is a nice-to-have: when children-service is off or slow, the answer is "unknown" (null) and everything else still works.
@Injectable()
export class ChildrenClient {
  private readonly logger = new Logger('ChildrenClient');

  constructor(private readonly config: ConfigService) {}

  isEnabled(): boolean {
    return !!this.config.get<string>('CHILDREN_SERVICE_URL');
  }

  // How many children this parent has, or null when we could not find out.
  async countForParent(
    parentId: string,
    authorization?: string,
  ): Promise<number | null> {
    if (!this.isEnabled()) return null;
    const base = (
      this.config.get<string>('CHILDREN_SERVICE_URL') ?? ''
    ).replace(/\/$/, '');
    const timeoutMs = Number(
      this.config.get('CHILDREN_SERVICE_TIMEOUT_MS') ?? 5000,
    );
    try {
      const res = await fetch(
        `${base}/children/parent/${encodeURIComponent(parentId)}`,
        {
          headers: authorization ? { Authorization: authorization } : {},
          signal: AbortSignal.timeout(timeoutMs),
        },
      );
      if (!res.ok) throw new Error(`children-service answered ${res.status}`);
      const body: unknown = await res.json();
      if (!Array.isArray(body))
        throw new Error('children-service sent something that is not a list');
      return body.length;
    } catch (err) {
      this.logger.warn(
        `could not count the children of ${parentId}: ${(err as Error).message}`,
      );
      return null;
    }
  }
}
