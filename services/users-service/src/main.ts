import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module';
import { configureApp } from './setup-app';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const origins = (config.get<string>('FRONTEND_ORIGIN') ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim());
  app.enableCors({ origin: origins });
  configureApp(app);
  const port = Number(config.get('PORT') ?? 4002);
  await app.listen(port);
  console.log(`users-service is running on http://localhost:${port}`);
}
void bootstrap();
