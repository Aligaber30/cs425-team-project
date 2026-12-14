import { Module } from '@nestjs/common';
import { RequestsModule } from '../requests/requests.module';
import { UsersClientModule } from '../users-client/users-client.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

@Module({
  imports: [RequestsModule, UsersClientModule.register()],
  controllers: [AuthController],
  providers: [AuthService],
})
export class AuthModule {}
