import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ChildrenModule } from './children/children.module.js';
import { CommonModule } from './common/common.module.js';
import { HealthModule } from './health/health.module.js';

@Module({
  imports: [
    // Reads PORT, MONGO_URI, FRONTEND_ORIGIN and JWT_SECRET from the local .env file.
    ConfigModule.forRoot({ isGlobal: true }),
    // This service's own database. No other service reads it directly.
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGO_URI'),
      }),
    }),
    // Reads the login tokens that auth-service signs. This service never signs tokens,
    // it only checks them with the same JWT_SECRET.
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
      }),
    }),
    // Validation pipe, logging interceptor, exception filter, request-id middleware.
    CommonModule,
    ChildrenModule,
    HealthModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
