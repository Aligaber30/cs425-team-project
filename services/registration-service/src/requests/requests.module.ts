import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { passwordHasherProvider } from '../common/password-hasher';
import { UsersClientModule } from '../users-client/users-client.module';
import { AlertsService } from './alerts.service';
import { InternalRegistrationsController } from './internal.controller';
import { RequestsController } from './requests.controller';
import { RequestsService } from './requests.service';
import { RegistrationRequest, RegistrationRequestSchema } from './schemas/registration-request.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: RegistrationRequest.name, schema: RegistrationRequestSchema }]),
    UsersClientModule.register(),
  ],
  controllers: [RequestsController, InternalRegistrationsController],
  providers: [RequestsService, AlertsService, passwordHasherProvider],
})
export class RequestsModule {}
