import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AttendanceModule } from './attendance/attendance.module.js';
import { CommonModule } from './common/common.module.js';
import { HealthModule } from './health/health.module.js';

@Module({
  imports: [
    // Reads PORT, MONGO_URI, CHILDREN_SERVICE_URL, JWT_SECRET and FRONTEND_ORIGIN
    // from the local .env file.
    ConfigModule.forRoot({ isGlobal: true }),
    // This service's own database. It never reads children-service's database:
    // it asks children-service over HTTP instead.
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGO_URI'),
      }),
    }),
    // Checks the login tokens that auth-service signs (HTTP routes and the live
    // feed). This service never signs tokens, it only checks them with the same
    // JWT_SECRET.
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
      }),
    }),
    // Exception filter, timing interceptor, request logger middleware.
    CommonModule,
    AttendanceModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
