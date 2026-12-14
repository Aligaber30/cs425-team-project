import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { configureGateway } from './setup-app';

async function bootstrap() {
  // bodyParser is off on purpose: the gateway forwards request bodies untouched, so it must not read them first.
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  app.set('trust proxy', 1); // behind a hosting proxy, so rate limiting sees the real visitor address
  app.enableShutdownHooks();
  const config = app.get(ConfigService);
  const origins = (config.get<string>('FRONTEND_ORIGIN') ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim());
  // The gateway is the only service the browser talks to, so it is the only one that answers CORS.
  app.enableCors({ origin: origins, exposedHeaders: ['x-request-id'] });
  configureGateway(app);
  const port = Number(config.get('PORT') ?? 4000);
  await app.listen(port);
  console.log(`api-gateway is running on http://localhost:${port}`);
}
void bootstrap();
