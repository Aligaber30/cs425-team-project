import {
  MiddlewareConsumer,
  Module,
  NestModule,
  ValidationPipe,
} from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { AllExceptionsFilter } from './filters/all-exceptions.filter.js';
import { LoggingInterceptor } from './interceptors/logging.interceptor.js';
import { RequestIdMiddleware } from './middleware/request-id.middleware.js';

// The app-wide building blocks, registered in one place so the running app and
// the e2e tests use exactly the same setup.
//
// NestJS runs them for each request in this order:
//   Middleware (RequestIdMiddleware)
//   -> Guards (JwtAuthGuard, RolesGuard, set on the controllers)
//   -> Interceptors (LoggingInterceptor, before the handler)
//   -> Pipes (ValidationPipe for bodies, ParseObjectIdPipe on :id params)
//   -> Controller -> Service -> MongoDB
//   -> Interceptors (LoggingInterceptor logs status and time)
// Any error thrown along the way is answered by AllExceptionsFilter.
@Module({
  providers: [
    // Checks request bodies against the DTO rules and drops unknown fields.
    // transform: the controller gets the cleaned values (see trim.decorator.ts).
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true, transform: true }),
    },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class CommonModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    // Every path, including unknown ones, so even a 404 gets a request id.
    consumer.apply(RequestIdMiddleware).forRoutes('{*splat}');
  }
}
