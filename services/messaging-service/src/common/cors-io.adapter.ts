import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { ServerOptions } from 'socket.io';
import { parseOrigins } from './cors.js';

// The Socket.IO server accepts the same websites as the HTTP routes (FRONTEND_ORIGIN).
export class CorsIoAdapter extends IoAdapter {
  constructor(
    app: INestApplicationContext,
    private readonly frontendOrigin: string | undefined,
  ) {
    super(app);
  }

  createIOServer(port: number, options?: Partial<ServerOptions>) {
    return super.createIOServer(port, {
      ...options,
      cors: { origin: parseOrigins(this.frontendOrigin) },
    } as ServerOptions);
  }
}
