// Turns a technical error into a sentence the user can act on.
export function friendlyError(err) {
  const message = err?.message || '';
  if (message === 'Failed to fetch' || message === 'Load failed' || message.includes('NetworkError')) {
    return 'We could not reach the server. Please try again in a moment.';
  }
  return message || 'Something went wrong. Please try again.';
}
