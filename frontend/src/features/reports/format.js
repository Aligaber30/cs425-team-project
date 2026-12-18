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

const MEAL_NAMES = { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snack' };

// "1 h 20 min", "45 min" or "2 h".
export function duration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

// The meals and naps of a day, from Ali's meals-service and naps-service (reports-service adds them
// to each report). Gives at most two lines: what the child ate and how they slept. A part that its
// service could not give right now (null) says so, muted, and the rest of the report still shows.
// Nothing at all when neither service has anything for that day.
export function careLines(mealsAndNaps) {
  if (!mealsAndNaps) return [];
  const { meals, naps, sleptMinutes } = mealsAndNaps;
  const lines = [];

  if (meals === null) lines.push({ key: 'meals', label: 'Meals', text: 'not available right now', muted: true });
  else if (meals.length > 0) {
    const text = meals.map((m) => `${MEAL_NAMES[m.mealType] || m.mealType}: ${m.food} (ate ${m.amount})`).join(' · ');
    lines.push({ key: 'meals', label: 'Meals', text });
  }

  if (naps === null) lines.push({ key: 'naps', label: 'Naps', text: 'not available right now', muted: true });
  else if (naps.length > 0) {
    const finished = naps.filter((n) => n.minutes !== null);
    const parts = [];
    if (finished.length > 0) {
      const count = finished.length > 1 ? ` in ${finished.length} naps` : '';
      const quality = finished.length === 1 && finished[0].quality ? ` (${finished[0].quality})` : '';
      parts.push(`Slept ${duration(sleptMinutes)}${count}${quality}`);
    }
    const asleep = naps.find((n) => n.minutes === null);
    if (asleep) parts.push(`Asleep since ${cairoTime(asleep.startedAt)}`);
    lines.push({ key: 'naps', label: 'Naps', text: parts.join(' · ') });
  }
  return lines;
}

// Turns a technical error into a sentence the user can act on.
export function friendlyError(err, service = 'reports-service') {
  const message = err?.message || '';
  if (message === 'Failed to fetch' || message === 'Load failed' || message.includes('NetworkError')) {
    return `We could not reach ${service}. Please check your connection and try again.`;
  }
  return message || 'Something went wrong. Please try again.';
}
