import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface.js';

export const DEFAULT_FRONTEND_ORIGIN = 'http://localhost:3000';

// FRONTEND_ORIGIN="https://a.example.com, https://b.example.com/" -> two clean origins.
// Missing or empty -> the local Next.js app only.
export function parseOrigins(value: string | undefined): string[] {
  const origins = (value ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter((o) => o.length > 0);
  return origins.length > 0 ? origins : [DEFAULT_FRONTEND_ORIGIN];
}

// Only these websites may call the service from a browser (HTTP and the live feed).
export function buildCorsOptions(value: string | undefined): CorsOptions {
  return { origin: parseOrigins(value), exposedHeaders: ['X-Response-Time'] };
}
