import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Rejects bodies that break the DTO rules (400) and removes fields the DTOs do
  // not declare. transform turns "2026-12-14" into a Date where the DTO says so.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  // The frontend (http://localhost:3000) calls this service from the browser.
  app.enableCors();
  await app.listen(process.env.PORT ?? 4004);
}
void bootstrap();
