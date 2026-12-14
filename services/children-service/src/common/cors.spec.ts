import { buildCorsOptions, parseOrigins } from './cors.js';

describe('parseOrigins', () => {
  it('defaults to the local frontend when FRONTEND_ORIGIN is missing', () => {
    expect(parseOrigins(undefined)).toEqual(['http://localhost:3000']);
  });

  it('defaults to the local frontend when FRONTEND_ORIGIN is empty or only commas', () => {
    expect(parseOrigins('')).toEqual(['http://localhost:3000']);
    expect(parseOrigins(' , ,')).toEqual(['http://localhost:3000']);
  });

  it('splits on commas, trims spaces and removes trailing slashes', () => {
    expect(
      parseOrigins(' https://wws.vercel.app/ ,http://localhost:3000'),
    ).toEqual(['https://wws.vercel.app', 'http://localhost:3000']);
  });
});

describe('buildCorsOptions', () => {
  it('allows only the listed origins and exposes X-Request-Id', () => {
    expect(buildCorsOptions('https://wws.vercel.app')).toEqual({
      origin: ['https://wws.vercel.app'],
      exposedHeaders: ['X-Request-Id'],
    });
  });
});
