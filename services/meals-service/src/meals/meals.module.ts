import { HttpModule } from '@nestjs/axios';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { childrenTimeoutMs } from '../children-client/children-timeout.js';
import { ChildrenClient } from '../children-client/children.client.js';
import { MealsController } from './meals.controller.js';
import { MealsService } from './meals.service.js';
import { Meal, MealSchema } from './schemas/meal.schema.js';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Meal.name, schema: MealSchema }]),
    // HTTP client for children-service. Gives up after CHILDREN_SERVICE_TIMEOUT_MS.
    HttpModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        baseURL: config.getOrThrow<string>('CHILDREN_SERVICE_URL'),
        timeout: childrenTimeoutMs(config.get<string>('CHILDREN_SERVICE_TIMEOUT_MS')),
      }),
    }),
  ],
  controllers: [MealsController],
  providers: [MealsService, ChildrenClient],
})
export class MealsModule {}
