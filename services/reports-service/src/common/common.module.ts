import { MiddlewareConsumer, Module, NestModule, ValidationPipe } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { AllExceptionsFilter } from './filters/all-exceptions.filter.js';
import { LoggingInterceptor } from './interceptors/logging.interceptor.js';
import { RequestIdMiddleware } from './middleware/request-id.middleware.js';

// The app-wide building blocks in one module, so the running service and the e2e tests
// are set up exactly the same way (the tests import this module too).
//
// For every request NestJS runs them in this order:
//   RequestIdMiddleware
//   -> guards (JwtAuthGuard, RolesGuard, placed on each controller)
//   -> LoggingInterceptor (start)
//   -> pipes (ValidationPipe on bodies, ParseObjectIdPipe on ids)
//   -> controller -> service -> MongoDB
//   -> LoggingInterceptor (logs the status and the time)
// Any error on the way is answered by AllExceptionsFilter as { statusCode, message }.
@Module({
  providers: [
    // Checks bodies against the DTO rules, drops unknown fields, and hands the controller the cleaned values.
    { provide: APP_PIPE, useValue: new ValidationPipe({ whitelist: true, transform: true }) },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class CommonModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Every path, unknown ones included, so even a 404 carries a request id.
    consumer.apply(RequestIdMiddleware).forRoutes('{*splat}');
  }
}
