import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { buildCorsOptions } from './common/cors.js';
import { setupSwagger } from './swagger.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Only the website(s) in FRONTEND_ORIGIN may call this service from a browser.
  app.enableCors(buildCorsOptions(process.env.FRONTEND_ORIGIN));
  // The pipe, interceptor, filter and middleware are registered in CommonModule.
  setupSwagger(app);
  await app.listen(process.env.PORT ?? 4010);
}
await bootstrap();
