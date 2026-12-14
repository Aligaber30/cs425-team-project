import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { childrenTimeoutMs } from '../children-client/children-timeout.js';
import { ChildrenClient } from '../children-client/children.client.js';
import { AttendanceController } from './attendance.controller.js';
import { AttendanceGateway } from './attendance.gateway.js';
import { AttendanceService } from './attendance.service.js';
import { Attendance, AttendanceSchema } from './schemas/attendance.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Attendance.name, schema: AttendanceSchema }]),
    // HTTP client for children-service. Gives up after CHILDREN_SERVICE_TIMEOUT_MS
    // (default 5 seconds) so a scan never hangs.
    HttpModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        baseURL: config.getOrThrow<string>('CHILDREN_SERVICE_URL'),
        timeout: childrenTimeoutMs(config.get<string>('CHILDREN_SERVICE_TIMEOUT_MS')),
      }),
    }),
  ],
  controllers: [AttendanceController],
  providers: [AttendanceService, ChildrenClient, AttendanceGateway],
})
export class AttendanceModule {}
