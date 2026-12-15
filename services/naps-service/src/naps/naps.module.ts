import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { childrenTimeoutMs } from '../children-client/children-timeout.js';
import { ChildrenClient } from '../children-client/children.client.js';
import { NapsController } from './naps.controller.js';
import { NapsService } from './naps.service.js';
import { Nap, NapSchema } from './schemas/nap.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Nap.name, schema: NapSchema }]),
    // HTTP client for children-service. Gives up after CHILDREN_SERVICE_TIMEOUT_MS.
    HttpModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        baseURL: config.getOrThrow<string>('CHILDREN_SERVICE_URL'),
        timeout: childrenTimeoutMs(config.get<string>('CHILDREN_SERVICE_TIMEOUT_MS')),
      }),
    }),
  ],
  controllers: [NapsController],
  providers: [NapsService, ChildrenClient],
})
export class NapsModule {}
