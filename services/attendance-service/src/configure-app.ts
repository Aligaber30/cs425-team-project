import { INestApplication, ValidationPipe } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { ServerOptions } from 'socket.io';
import { buildCorsOptions } from './common/cors.js';

// socket.io server that only accepts the same websites as the HTTP routes.
class CorsIoAdapter extends IoAdapter {
  constructor(
    app: INestApplication,
    private readonly origins: string[] | boolean | string,
  ) {
    super(app);
  }

  createIOServer(port: number, options?: Partial<ServerOptions>) {
    return super.createIOServer(port, {
      ...options,
      cors: { origin: this.origins },
    } as ServerOptions);
  }
}

// Settings shared by main.ts and the end-to-end tests, so the tests run the app
// exactly as it runs for real.
export function configureApp(app: INestApplication, frontendOrigin: string | undefined): void {
  // Rejects bodies that break the DTO rules (400) and removes fields the DTOs do
  // not declare. transform turns "2026-12-14" into a Date where the DTO says so.
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  // Only the websites in FRONTEND_ORIGIN may call this service from a browser.
  const cors = buildCorsOptions(frontendOrigin);
  app.enableCors(cors);
  app.useWebSocketAdapter(new CorsIoAdapter(app, cors.origin as string[]));
}
