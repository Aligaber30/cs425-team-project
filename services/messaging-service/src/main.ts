import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { buildCorsOptions } from './common/cors.js';
import { CorsIoAdapter } from './common/cors-io.adapter.js';
import { setupSwagger } from './swagger.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  // Browsers normally reach this service through the API Gateway; these origins matter when it is called directly.
  app.enableCors(buildCorsOptions(process.env.FRONTEND_ORIGIN));
  // The live chat socket (ChatGateway) accepts the same websites.
  app.useWebSocketAdapter(new CorsIoAdapter(app, process.env.FRONTEND_ORIGIN));
  app.enableShutdownHooks();
  // The pipe, interceptor, filter and middleware are registered in CommonModule.
  setupSwagger(app);
  const port = Number(process.env.PORT ?? 4007);
  await app.listen(port);
  console.log(`messaging-service is running on http://localhost:${port}`);
}
await bootstrap();
