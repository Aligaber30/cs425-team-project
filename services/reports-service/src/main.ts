import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { buildCorsOptions } from './common/cors.js';
import { setupSwagger } from './swagger.js';

async function bootstrap() {
  // rawBody: the webhook signature is checked on the exact bytes messaging-service sent.
  const app = await NestFactory.create(AppModule, { rawBody: true });
  // Browsers normally reach this service through the API Gateway; these origins matter when it is called directly.
  app.enableCors(buildCorsOptions(process.env.FRONTEND_ORIGIN));
  app.enableShutdownHooks();
  // The pipe, interceptor, filter and middleware are registered in CommonModule.
  setupSwagger(app);
  const port = Number(process.env.PORT ?? 4008);
  await app.listen(port);
  console.log(`reports-service is running on http://localhost:${port}`);
}
await bootstrap();
