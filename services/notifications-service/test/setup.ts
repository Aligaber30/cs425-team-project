import { INestApplication } from '@nestjs/common';
import { configureApp } from '../src/setup-app';

// Same global settings as production, but with the logs switched off so test output stays clean.
export function setupApp(app: INestApplication) {
  configureApp(app);
  app.useLogger(false);
}
