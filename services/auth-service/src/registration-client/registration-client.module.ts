import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RegistrationClient } from './registration-client.service';

// Lets auth-service ask registration-service about sign-up requests. Short wait: it is only a nicer error message.
@Module({
  imports: [
    HttpModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        timeout: Number(config.get('REGISTRATION_SERVICE_TIMEOUT_MS') ?? 5000),
      }),
    }),
  ],
  providers: [RegistrationClient],
  exports: [RegistrationClient],
})
export class RegistrationClientModule {}
