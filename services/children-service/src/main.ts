import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Let the Next.js frontend (another port) call this service.
  app.enableCors();

  // Check request bodies against the DTO rules and drop unknown fields.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true }));

  await app.listen(process.env.PORT ?? 4003);
}
await bootstrap();
