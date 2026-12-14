import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Let the Next.js frontend (another port) call this service.
  // X-Request-Id is exposed so the browser can read it when reporting a problem.
  app.enableCors({ exposedHeaders: ['X-Request-Id'] });

  // The validation pipe, interceptor, exception filter and middleware are
  // registered in CommonModule (src/common/common.module.ts).

  await app.listen(process.env.PORT ?? 4003);
}
await bootstrap();
