import { HttpModule } from '@nestjs/axios';
import { DynamicModule, Module } from '@nestjs/common';
import { UsersClient } from './users-client.service';

export interface UsersClientOptions {
  /** How long to wait for users-service before giving up, in milliseconds. */
  timeoutMs?: number;
}

// A dynamic module: the importing module can configure it, e.g. UsersClientModule.register({ timeoutMs: 3000 }).
@Module({})
export class UsersClientModule {
  static register(options: UsersClientOptions = {}): DynamicModule {
    return {
      module: UsersClientModule,
      imports: [HttpModule.register({ timeout: options.timeoutMs ?? 5000 })],
      providers: [UsersClient],
      exports: [UsersClient],
    };
  }
}
