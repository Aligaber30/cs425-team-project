// Text for the review trail on the admin requests page: who decided and when.

// "15 Dec at 8:42 PM" (the year is added only when it is not this year)
export function formatWhen(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  const date = { day: 'numeric', month: 'short' };
  if (d.getFullYear() !== new Date().getFullYear()) date.year = 'numeric';
  const day = d.toLocaleDateString('en-GB', date);
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${day} at ${time}`;
}

// "Approved by Mona on 15 Dec at 8:42 PM". Requests reviewed before names were saved say "an admin".
export function reviewLine(request) {
  if (request.status !== 'approved' && request.status !== 'rejected') return '';
  const verb = request.status === 'approved' ? 'Approved' : 'Rejected';
  const who = request.reviewedByName || 'an admin';
  const when = request.reviewedAt ? ` on ${formatWhen(request.reviewedAt)}` : '';
  return `${verb} by ${who}${when}`;
}

// The reasons an admin can pick when rejecting. The applicant sees the chosen one and can fix the request.
export const REJECT_REASONS = [
  'Please use your school email address',
  'Your name does not match our records',
  'Your details are incomplete or unclear',
  'Please contact the nursery office',
];
