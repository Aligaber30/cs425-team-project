import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getJson } from './service-request.js';

// The few fields of a child that reports-service needs. The child itself lives in children-service.
export interface ChildRef {
  _id: string;
  name: string;
  classroom: string;
  parentId: string;
}

const DEFAULT_TIMEOUT_MS = 5000;

// Integration with Hala's children-service. The caller's own token is passed on, so children-service
// decides by its own rules: staff may read every child, a parent only their own (403 otherwise).
@Injectable()
export class ChildrenClient {
  private readonly baseUrl: string;
  private readonly timeoutMs: number;

  constructor(config: ConfigService) {
    this.baseUrl = (config.get<string>('CHILDREN_SERVICE_URL') ?? 'http://localhost:4003').replace(/\/+$/, '');
    this.timeoutMs = Number(config.get('CHILDREN_SERVICE_TIMEOUT_MS')) || DEFAULT_TIMEOUT_MS;
  }

  /** One child. 404 when it does not exist, 403 when a parent asks for another family's child. */
  getChild(childId: string, authorization?: string): Promise<ChildRef> {
    return this.get<ChildRef>(`/children/${encodeURIComponent(childId)}`, authorization);
  }

  /** All children of one parent. */
  listByParent(parentId: string, authorization?: string): Promise<ChildRef[]> {
    return this.get<ChildRef[]>(`/children/parent/${encodeURIComponent(parentId)}`, authorization);
  }

  /** All children of one class (staff only). */
  listByClassroom(classroom: string, authorization?: string): Promise<ChildRef[]> {
    return this.get<ChildRef[]>(`/children/classroom/${encodeURIComponent(classroom)}`, authorization);
  }

  private get<T>(path: string, authorization?: string): Promise<T> {
    return getJson<T>({
      service: 'children-service',
      url: `${this.baseUrl}${path}`,
      authorization,
      timeoutMs: this.timeoutMs,
      notFound: 'Child not found',
    });
  }
}
