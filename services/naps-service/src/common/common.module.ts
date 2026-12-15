import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { HttpErrorFilter } from './filters/http-error.filter.js';
import { TimingInterceptor } from './interceptors/timing.interceptor.js';
import { RequestLoggerMiddleware } from './middleware/request-logger.middleware.js';

// The building blocks every request goes through, in NestJS's order:
//   RequestLoggerMiddleware -> guards (@Role) -> TimingInterceptor
//   -> pipes (ValidationPipe, ParseObjectIdPipe, ParseDayPipe) -> controller
// Any error on the way -> HttpErrorFilter.
@Module({
  providers: [
    { provide: APP_FILTER, useClass: HttpErrorFilter },
    { provide: APP_INTERCEPTOR, useClass: TimingInterceptor },
  ],
})
export class CommonModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestLoggerMiddleware).forRoutes('{*splat}');
  }
}
