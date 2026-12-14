import { INestApplication } from '@nestjs/common';
import { configureGateway } from '../src/setup-app';

// Same settings as production, with the request log switched off so test output stays clean.
export function setupApp(app: INestApplication) {
  configureGateway(app, { log: false });
  app.useLogger(false);
}
