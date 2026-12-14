import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createProxyMiddleware, type RequestHandler } from 'http-proxy-middleware';
import type { NextFunction, Request, Response } from 'express';
import type { IncomingMessage } from 'node:http';
import type { Socket } from 'node:net';
import type { Duplex } from 'node:stream';
import { GATEWAY_ROUTES, type GatewayRoute } from './routes';

export interface ResolvedRoute extends GatewayRoute {
  target: string;
  /** Forwards normal requests (they time out when the service does not answer). */
  proxy: RequestHandler;
  /** Forwards live streams (Server-Sent Events): no time limit, they stay open. */
  streamProxy: RequestHandler;
}

// Turns routes.ts into working proxies and decides, for every request, which service gets it.
@Injectable()
export class GatewayService {
  readonly routes: ResolvedRoute[];

  constructor(private readonly config: ConfigService) {
    const timeoutMs = Number(this.config.get('GATEWAY_TIMEOUT_MS') ?? 65_000);
    this.routes = GATEWAY_ROUTES.map((r) => {
      const target = (this.config.get<string>(r.envVar) ?? r.defaultUrl).replace(/\/+$/, '');
      return { ...r, target, proxy: this.makeProxy(r.service, target, timeoutMs), streamProxy: this.makeProxy(r.service, target, 0) };
    });
  }

  private makeProxy(service: string, target: string, proxyTimeout: number): RequestHandler {
    return createProxyMiddleware({
      target,
      changeOrigin: true,
      xfwd: true, // tells the service the visitor's real address (x-forwarded-for)
      proxyTimeout,
      on: {
        // The gateway answers the browser's CORS check. Drop the service's own CORS headers so the browser sees one set only.
        proxyRes: (proxyRes) => {
          for (const name of Object.keys(proxyRes.headers)) {
            if (name.startsWith('access-control-')) delete proxyRes.headers[name];
          }
        },
        error: (err, _req, res) => {
          const response = res as Response;
          if (response.headersSent || typeof response.status !== 'function') return;
          const timedOut = (err as NodeJS.ErrnoException).code === 'ECONNRESET' || /timeout/i.test(err.message);
          const status = timedOut ? 504 : 502;
          response.status(status).json({
            statusCode: status,
            message: timedOut
              ? `${service} took too long to answer. Please try again.`
              : `${service} is not reachable right now. Please try again in a moment.`,
            timestamp: new Date().toISOString(),
          });
        },
      },
    });
  }

  /** The route whose prefix starts this address, or undefined. */
  match(pathname: string): ResolvedRoute | undefined {
    return this.routes.find((r) => r.prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`)));
  }

  /** True for addresses that stay open a long time (live feeds), so they get no time limit and no rate limit. */
  isLongLived(pathname: string): boolean {
    const route = this.match(pathname);
    return !!route?.longLivedPrefixes?.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  }

  /** Forwards a WebSocket upgrade (the live feed) to the right service. Anything else is closed. */
  upgrade(req: IncomingMessage, socket: Duplex, head: Buffer): void {
    const pathname = (req.url ?? '').split('?')[0];
    const route = this.isLongLived(pathname) ? this.match(pathname) : undefined;
    if (!route) {
      socket.destroy();
      return;
    }
    route.streamProxy.upgrade?.(req, socket as Socket, head);
  }

  /** Express middleware: forwards matching requests, blocks internal ones, lets everything else continue. */
  handler() {
    return (req: Request, res: Response, next: NextFunction) => {
      const pathname = req.path;
      // Routes that only other services may call never leave the gateway.
      if (pathname === '/internal' || pathname.startsWith('/internal/')) {
        res.status(404).json({
          statusCode: 404,
          message: 'Not found',
          path: pathname,
          timestamp: new Date().toISOString(),
        });
        return;
      }
      const route = this.match(pathname);
      if (!route) return next();
      const isStream = (req.headers.accept ?? '').includes('text/event-stream') || this.isLongLived(pathname);
      return (isStream ? route.streamProxy : route.proxy)(req, res, next);
    };
  }

  /** Asks every service for /health (3 second limit) so one page shows what is up. */
  async checkServices() {
    const unique = [...new Map(this.routes.map((r) => [r.service, r])).values()];
    const results = await Promise.all(
      unique.map(async (r) => {
        const started = Date.now();
        try {
          const res = await fetch(`${r.target}/health`, { signal: AbortSignal.timeout(3000) });
          return { service: r.service, required: r.required, status: res.ok ? 'up' : 'down', ms: Date.now() - started };
        } catch {
          return { service: r.service, required: r.required, status: 'down', ms: Date.now() - started };
        }
      }),
    );
    const degraded = results.some((s) => s.required && s.status === 'down');
    return { status: degraded ? 'degraded' : 'ok', services: results };
  }
}
