import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';

// Also shows the lifecycle hooks: one runs when the app has started, one when it is shutting down.
@Injectable()
export class HealthService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger('Health');
  private readonly startedAt = Date.now();

  onApplicationBootstrap() {
    this.logger.log('Application started');
  }

  onApplicationShutdown(signal?: string) {
    this.logger.log(`Shutting down${signal ? ` (${signal})` : ''}`);
  }

  status() {
    return { status: 'ok', uptimeSeconds: Math.round((Date.now() - this.startedAt) / 1000) };
  }
}
