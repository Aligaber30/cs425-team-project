import { HttpModule } from '@nestjs/axios';
import { DynamicModule, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UsersClient } from './users-client.service';

export interface UsersClientOptions {
  /** How long to wait for users-service before giving up, in milliseconds. */
  timeoutMs?: number;
}

// A dynamic module: the importing module can configure it, e.g. UsersClientModule.register({ timeoutMs: 3000 }).
// Without an option it uses USERS_SERVICE_TIMEOUT_MS from the environment (default 5000). A free hosting plan puts
// idle services to sleep, so online we set it to 60000 to give users-service time to wake up.
@Module({})
export class UsersClientModule {
  static register(options: UsersClientOptions = {}): DynamicModule {
    return {
      module: UsersClientModule,
      imports: [
        HttpModule.registerAsync({
          inject: [ConfigService],
          useFactory: (config: ConfigService) => ({
            timeout: options.timeoutMs ?? Number(config.get('USERS_SERVICE_TIMEOUT_MS') ?? 5000),
          }),
        }),
      ],
      providers: [UsersClient],
      exports: [UsersClient],
    };
  }
}
