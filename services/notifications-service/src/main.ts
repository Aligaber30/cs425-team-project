import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { configureApp } from './setup-app';
import { setupSwagger } from './swagger';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.set('trust proxy', 1); // behind a hosting proxy, so rate limiting sees the real visitor address
  app.enableShutdownHooks(); // lets onApplicationShutdown run on Ctrl+C or a platform restart
  const config = app.get(ConfigService);
  const origins = (
    config.get<string>('FRONTEND_ORIGIN') ?? 'http://localhost:3000'
  )
    .split(',')
    .map((o) => o.trim());
  app.enableCors({ origin: origins });
  configureApp(app);
  setupSwagger(app);
  const port = Number(config.get('PORT') ?? 4012);
  await app.listen(port);
  console.log(`notifications-service is running on http://localhost:${port}`);
}
void bootstrap();
