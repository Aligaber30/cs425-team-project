import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { configureApp } from './configure-app.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // The validation pipe, CORS and the live feed's CORS are set in configure-app.ts;
  // the filter, interceptor, middleware and guards are registered in CommonModule
  // and with @Role(...) on each route.
  configureApp(app, process.env.FRONTEND_ORIGIN);
  await app.listen(process.env.PORT ?? 4004);
}
void bootstrap();
