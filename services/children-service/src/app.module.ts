import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ChildrenModule } from './children/children.module.js';
import { CommonModule } from './common/common.module.js';

@Module({
  imports: [
    // Reads PORT and MONGO_URI from the local .env file.
    ConfigModule.forRoot({ isGlobal: true }),
    // This service's own database. No other service reads it directly.
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGO_URI'),
      }),
    }),
    // Validation pipe, logging interceptor, exception filter, request-id middleware.
    CommonModule,
    ChildrenModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
