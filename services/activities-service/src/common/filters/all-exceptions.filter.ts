import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';

export interface ErrorBody {
  statusCode: number;
  message: string;
}

// Turns a message that may be a list (validation errors) into one readable sentence.
function toSentence(message: unknown, fallback: string): string {
  if (Array.isArray(message)) return message.map(String).join('; ');
  if (typeof message === 'string' && message.length > 0) return message;
  return fallback;
}

// Every error leaves the service in one shape: { statusCode, message }.
// Errors that are not HttpExceptions are mapped where the cause is known,
// otherwise they become a generic 500 and the details stay in the server log.
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  toBody(exception: unknown): ErrorBody {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const response = exception.getResponse();
      const message =
        typeof response === 'string'
          ? response
          : (response as { message?: unknown }).message;
      return { statusCode, message: toSentence(message, exception.message) };
    }

    const error = exception as {
      name?: string;
      code?: number;
      message?: string;
      errors?: Record<string, { message?: string }>;
    } | null;

    // Safety nets: these are normally caught earlier by the pipe and the service.
    if (error?.name === 'CastError') {
      return { statusCode: HttpStatus.BAD_REQUEST, message: 'Invalid id' };
    }
    if (error?.name === 'ValidationError' && error.errors) {
      const messages = Object.values(error.errors).map((e) => e.message);
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        message: toSentence(messages, 'Validation failed'),
      };
    }
    if (error?.code === 11000) {
      return {
        statusCode: HttpStatus.CONFLICT,
        message: 'A record with this value already exists',
      };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Internal server error',
    };
  }

  catch(exception: unknown, host: ArgumentsHost): void {
    const body = this.toBody(exception);
    if (body.statusCode >= 500) {
      this.logger.error(
        exception instanceof Error ? exception.stack : String(exception),
      );
    }
    host.switchToHttp().getResponse<Response>().status(body.statusCode).json(body);
  }
}
