import { buildCorsOptions, DEFAULT_FRONTEND_ORIGIN, parseOrigins } from './cors.js';

describe('CORS settings', () => {
  it('defaults to the local frontend when FRONTEND_ORIGIN is missing or empty', () => {
    expect(parseOrigins(undefined)).toEqual([DEFAULT_FRONTEND_ORIGIN]);
    expect(parseOrigins(' , ')).toEqual([DEFAULT_FRONTEND_ORIGIN]);
  });

  it('splits, trims and drops trailing slashes', () => {
    expect(parseOrigins(' https://a.example.com/, http://localhost:3000 ')).toEqual([
      'https://a.example.com',
      'http://localhost:3000',
    ]);
  });

  it('exposes X-Response-Time to the browser', () => {
    expect(buildCorsOptions('https://a.example.com')).toEqual({
      origin: ['https://a.example.com'],
      exposedHeaders: ['X-Response-Time'],
    });
  });
});
