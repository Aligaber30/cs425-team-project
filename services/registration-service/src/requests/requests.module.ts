import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { passwordHasherProvider } from '../common/password-hasher';
import { NotificationsClientModule } from '../notifications-client/notifications-client.module';
import { UsersClientModule } from '../users-client/users-client.module';
import { InternalRegistrationsController } from './internal.controller';
import { RequestsController } from './requests.controller';
import { RequestsService } from './requests.service';
import { RegistrationRequest, RegistrationRequestSchema } from './schemas/registration-request.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: RegistrationRequest.name, schema: RegistrationRequestSchema }]),
    UsersClientModule.register(),
    NotificationsClientModule,
  ],
  controllers: [RequestsController, InternalRegistrationsController],
  providers: [RequestsService, passwordHasherProvider],
})
export class RequestsModule {}
