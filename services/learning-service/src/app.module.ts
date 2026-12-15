import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import { GradesModule } from './grades/grades.module.js';
import { LessonsModule } from './lessons/lessons.module.js';
import { CommonModule } from './common/common.module.js';
import { HealthModule } from './health/health.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // This service's own database. No other service reads it directly.
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({ uri: config.getOrThrow<string>('MONGO_URI') }),
    }),
    // Only checks the login tokens that auth-service signs, with the same JWT_SECRET.
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({ secret: config.getOrThrow<string>('JWT_SECRET') }),
    }),
    // Validation pipe, logging interceptor, exception filter, request-id middleware.
    CommonModule,
    LessonsModule,
    GradesModule,
    HealthModule,
  ],
})
export class AppModule {}
