import { childrenTimeoutMs, DEFAULT_CHILDREN_TIMEOUT_MS } from './children-timeout.js';

describe('CHILDREN_SERVICE_TIMEOUT_MS', () => {
  it('uses the value when it is a positive whole number', () => {
    expect(childrenTimeoutMs('60000')).toBe(60000);
  });

  it.each([undefined, '', 'abc', '0', '-5', '2.5'])('falls back to 5 seconds for %j', (value) => {
    expect(childrenTimeoutMs(value)).toBe(DEFAULT_CHILDREN_TIMEOUT_MS);
  });
});
