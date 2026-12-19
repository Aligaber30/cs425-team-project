import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface.js';

export const DEFAULT_FRONTEND_ORIGIN = 'http://localhost:3000';

// Turns FRONTEND_ORIGIN ("https://a.app, https://b.app/") into a clean list.
// Empty or missing values fall back to the local Next.js dev server.
export function parseOrigins(value: string | undefined): string[] {
  const origins = (value ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter((o) => o.length > 0);
  return origins.length > 0 ? origins : [DEFAULT_FRONTEND_ORIGIN];
}

// Only the listed websites may call this service from a browser.
// X-Request-Id is exposed so the frontend can read it when reporting a problem.
export function buildCorsOptions(value: string | undefined): CorsOptions {
  return {
    origin: parseOrigins(value),
    exposedHeaders: ['X-Request-Id'],
  };
}
