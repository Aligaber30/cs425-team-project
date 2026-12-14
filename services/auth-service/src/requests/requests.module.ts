import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersClientModule } from '../users-client/users-client.module';
import { AlertsService } from './alerts.service';
import { RequestsController } from './requests.controller';
import { RequestsService } from './requests.service';
import { RegistrationRequest, RegistrationRequestSchema } from './schemas/registration-request.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: RegistrationRequest.name, schema: RegistrationRequestSchema }]),
    UsersClientModule,
  ],
  controllers: [RequestsController],
  providers: [RequestsService, AlertsService],
  exports: [RequestsService],
})
export class RequestsModule {}
