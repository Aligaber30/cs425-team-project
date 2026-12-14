import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { AttendanceModule } from './attendance/attendance.module.js';

@Module({
  imports: [
    // Reads PORT, MONGO_URI and CHILDREN_SERVICE_URL from the local .env file.
    ConfigModule.forRoot({ isGlobal: true }),
    // This service's own database. It never reads children-service's database:
    // it asks children-service over HTTP instead.
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGO_URI'),
      }),
    }),
    AttendanceModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
