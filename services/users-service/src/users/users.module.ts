import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { passwordHasherProvider } from '../common/password-hasher';
import { InternalUsersController } from './internal.controller';
import { PublicUsersController } from './public.controller';
import { User, UserSchema } from './schemas/user.schema';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [MongooseModule.forFeature([{ name: User.name, schema: UserSchema }])],
  controllers: [UsersController, InternalUsersController, PublicUsersController],
  providers: [UsersService, passwordHasherProvider],
  exports: [UsersService],
})
export class UsersModule {}
