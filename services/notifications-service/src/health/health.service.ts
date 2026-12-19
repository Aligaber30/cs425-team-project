import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';

const STATES = ['disconnected', 'connected', 'connecting', 'disconnecting'];

// Also shows the lifecycle hooks: one runs when the app has started, one when it is shutting down.
@Injectable()
export class HealthService
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger('Health');
  private readonly startedAt = Date.now();

  constructor(@InjectConnection() private readonly connection: Connection) {}

  onApplicationBootstrap() {
    this.logger.log('Application started');
  }

  onApplicationShutdown(signal?: string) {
    this.logger.log(`Shutting down${signal ? ` (${signal})` : ''}`);
  }

  status() {
    const database = STATES[this.connection.readyState] ?? 'unknown';
    return {
      status: database === 'connected' ? 'ok' : 'degraded',
      database,
      uptimeSeconds: Math.round((Date.now() - this.startedAt) / 1000),
    };
  }
}
