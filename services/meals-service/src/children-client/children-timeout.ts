// How long a call to children-service may take before the request answers 503.
// 5 seconds on a laptop. On Render's free plan a sleeping service needs up to about
// a minute to wake up, so set CHILDREN_SERVICE_TIMEOUT_MS=60000 there.
export const DEFAULT_CHILDREN_TIMEOUT_MS = 5000;

export function childrenTimeoutMs(value: string | undefined): number {
  const ms = Number(value);
  return Number.isInteger(ms) && ms > 0 ? ms : DEFAULT_CHILDREN_TIMEOUT_MS;
}
