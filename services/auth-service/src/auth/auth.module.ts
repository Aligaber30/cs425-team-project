import { Module } from '@nestjs/common';
import { RegistrationClientModule } from '../registration-client/registration-client.module';
import { UsersClientModule } from '../users-client/users-client.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [RegistrationClientModule, UsersClientModule.register()],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
