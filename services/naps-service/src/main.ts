import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './configure-app.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configureApp(app, process.env.FRONTEND_ORIGIN);
  await app.listen(process.env.PORT ?? 4005);
}
void bootstrap();
