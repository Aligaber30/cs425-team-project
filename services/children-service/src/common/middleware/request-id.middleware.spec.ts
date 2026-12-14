import type { Request, Response } from 'express';
import { RequestIdMiddleware } from './request-id.middleware.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function run(headers: Record<string, unknown>) {
  const req = { headers: { ...headers } } as unknown as Request;
  const res = { setHeader: vi.fn() };
  const next = vi.fn();
  new RequestIdMiddleware().use(req, res as unknown as Response, next);
  return { req, res, next };
}

describe('RequestIdMiddleware', () => {
  it('creates a new id when the request has none', () => {
    const { req, res, next } = run({});
    const id = req.headers['x-request-id'] as string;
    expect(id).toMatch(UUID);
    expect(res.setHeader).toHaveBeenCalledWith('X-Request-Id', id);
    expect(next).toHaveBeenCalledOnce();
  });

  it('reuses a safe incoming id', () => {
    const { req, res } = run({ 'x-request-id': 'scan-42_abc' });
    expect(req.headers['x-request-id']).toBe('scan-42_abc');
    expect(res.setHeader).toHaveBeenCalledWith('X-Request-Id', 'scan-42_abc');
  });

  it.each([
    ['has spaces and newlines', 'bad id\nINJECTED LOG LINE'],
    ['is too long', 'x'.repeat(101)],
  ])('replaces an incoming id that %s', (_label, value) => {
    const { req } = run({ 'x-request-id': value });
    expect(req.headers['x-request-id']).toMatch(UUID);
  });

  it('gives different requests different ids', () => {
    const a = run({}).req.headers['x-request-id'];
    const b = run({}).req.headers['x-request-id'];
    expect(a).not.toBe(b);
  });
});
