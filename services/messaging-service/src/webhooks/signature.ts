import { createHmac } from 'node:crypto';

// How every webhook POST is signed. A subscriber checks it like this (reports-service does):
//   1. read X-Webhook-Timestamp and the raw body, exactly as received
//   2. compute HMAC-SHA256 of `${timestamp}.${body}` with the shared secret, as hex
//   3. compare it with X-Webhook-Signature (after "sha256=") in constant time
//   4. refuse a timestamp more than 5 minutes old, so a copied request cannot be replayed later
// The timestamp is inside the signed text, so it cannot be changed without breaking the signature.
export const SIGNATURE_HEADER = 'X-Webhook-Signature';
export const TIMESTAMP_HEADER = 'X-Webhook-Timestamp';
export const EVENT_ID_HEADER = 'X-Webhook-Id';
export const EVENT_TYPE_HEADER = 'X-Webhook-Event';
export const ATTEMPT_HEADER = 'X-Webhook-Attempt';

export function sign(secret: string, timestamp: number, body: string): string {
  return `sha256=${createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex')}`;
}
