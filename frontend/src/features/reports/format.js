// Small helpers shared by the daily-report and announcement pages.

// The same lists and limits as reports-service (src/reports/schemas/report.schema.ts).
export const MOODS = [
  { value: 'happy', label: 'Happy', tone: 'green' },
  { value: 'calm', label: 'Calm', tone: '' },
  { value: 'tired', label: 'Tired', tone: 'amber' },
  { value: 'upset', label: 'Upset', tone: 'pink' },
  { value: 'unwell', label: 'Unwell', tone: 'pink' },
];
export const NOTE_MAX_LENGTH = 1000;
export const NEEDS_MAX_LENGTH = 300;
export const TITLE_MAX_LENGTH = 120;
export const BODY_MAX_LENGTH = 2000;

export const moodOf = (value) => MOODS.find((m) => m.value === value) || { value, label: value, tone: '' };

const pad = (n) => String(n).padStart(2, '0');

// "2026-12-18" for a date, in the browser's own time zone (the nursery's day, not UTC).
export function localDay(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// Today in Cairo, for pages built on the server (the server's clock may be in UTC).
export function cairoDay(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(now);
}

// The day `n` days after `day` (a negative n goes back).
export function shiftDay(day, n) {
  const at = new Date(`${day}T12:00:00Z`);
  at.setUTCDate(at.getUTCDate() + n);
  return at.toISOString().slice(0, 10);
}

// "Today", "Yesterday" or "Thursday 17 December".
export function dayTitle(day, today) {
  if (day === today) return 'Today';
  if (day === shiftDay(today, -1)) return 'Yesterday';
  return new Date(`${day}T12:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

// "15:20" in Cairo time, the same on the server and in the browser.
export function cairoTime(value) {
  if (!value) return '';
  return new Date(value).toLocaleTimeString('en-GB', { timeZone: 'Africa/Cairo', hour: '2-digit', minute: '2-digit' });
}

// "18 December 2026" in Cairo time.
export function cairoDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-GB', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'long', year: 'numeric' });
}

// "2 from the family · 1 from the teachers", from the counts reports-service builds out of
// messaging-service's webhooks. Empty when nobody wrote that day.
export function messageSummary(messages, { family = 'the family', staff = 'the teachers' } = {}) {
  if (!messages || messages.fromFamily + messages.fromStaff === 0) return '';
  const parts = [];
  if (messages.fromFamily) parts.push(`${messages.fromFamily} from ${family}`);
  if (messages.fromStaff) parts.push(`${messages.fromStaff} from ${staff}`);
  const total = messages.fromFamily + messages.fromStaff;
  return `${total} chat ${total === 1 ? 'message' : 'messages'}: ${parts.join(' · ')}`;
}

// Turns a technical error into a sentence the user can act on.
export function friendlyError(err, service = 'reports-service') {
  const message = err?.message || '';
  if (message === 'Failed to fetch' || message === 'Load failed' || message.includes('NetworkError')) {
    return `We could not reach ${service}. Please check your connection and try again.`;
  }
  return message || 'Something went wrong. Please try again.';
}
