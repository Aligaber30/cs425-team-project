import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NextFunction, Request, Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import { AllExceptionsFilter } from './common/all-exceptions.filter';
import { RequestIdMiddleware } from './common/request-id.middleware';
import { GatewayService } from './gateway/gateway.service';

// Writes one line per request: method, address (login token hidden), answer and time.
function requestLog(req: Request, res: Response, next: NextFunction) {
  const started = Date.now();
  res.on('finish', () => {
    const url = req.originalUrl.replace(/([?&]token=)[^&]*/, '$1[hidden]');
    console.log(`${req.method} ${url} ${res.statusCode} +${Date.now() - started}ms`);
  });
  next();
}

// Everything that must be the same in production and in the tests. The ORDER matters:
// request id, rate limit, forwarding (the Nest routes /health and / come last).
export function configureGateway(app: INestApplication, options: { log?: boolean } = {}): void {
  const config = app.get(ConfigService);
  const gateway = app.get(GatewayService);
  const requestId = new RequestIdMiddleware();
  app.use((req: Request, res: Response, next: NextFunction) => requestId.use(req, res, next));
  if (options.log !== false) app.use(requestLog);
  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: Number(config.get('RATE_LIMIT_PER_MINUTE') ?? 600), // per visitor address
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      // Preflight checks, the health page and the long-lived streams are not counted.
      skip: (req) =>
        req.method === 'OPTIONS' ||
        req.path === '/health' ||
        (req.headers.accept ?? '').includes('text/event-stream') ||
        gateway.isLongLived(req.path),
      handler: (_req, res) => {
        res.status(429).json({
          statusCode: 429,
          message: 'Too many requests. Please wait a moment and try again.',
          timestamp: new Date().toISOString(),
        });
      },
    }),
  );
  app.use(gateway.handler());
  // Live feeds over WebSocket (Socket.IO) are forwarded to the service that owns them.
  app.getHttpServer().on('upgrade', (req, socket, head) => gateway.upgrade(req, socket, head));
  app.useGlobalFilters(new AllExceptionsFilter());
}
