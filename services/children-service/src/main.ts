import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { buildCorsOptions } from './common/cors.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Only the frontend website(s) in FRONTEND_ORIGIN may call this service from a
  // browser (comma separated; default http://localhost:3000).
  app.enableCors(buildCorsOptions(process.env.FRONTEND_ORIGIN));

  // The validation pipe, guards, interceptor, exception filter and middleware are
  // registered in CommonModule (src/common/common.module.ts).

  await app.listen(process.env.PORT ?? 4003);
}
await bootstrap();
