// Small helpers for the chat pages.

export const MESSAGE_MAX_LENGTH = 1000;

const sameDay = (a, b) => a.toDateString() === b.toDateString();

// "09:41" today, "Mon 14 Dec, 09:41" on another day.
export function formatWhen(value, now = new Date()) {
  if (!value) return '';
  const at = new Date(value);
  const time = at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (sameDay(at, now)) return time;
  return `${at.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}, ${time}`;
}

// A day line between messages: "Today", "Yesterday" or "Mon 14 Dec".
export function dayLabel(value, now = new Date()) {
  const at = new Date(value);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(at, now)) return 'Today';
  if (sameDay(at, yesterday)) return 'Yesterday';
  return at.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}

// Adds a message to a list once (the sender gets it twice: as the POST answer and from the socket).
export function addOnce(list, message) {
  if (list.some((m) => m._id === message._id)) return list;
  return [...list, message].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
}

// Turns a technical error into a sentence the user can act on.
export function friendlyError(err) {
  const message = err?.message || '';
  if (message === 'Failed to fetch' || message === 'Load failed' || message.includes('NetworkError')) {
    return 'We could not reach the messaging service. Please check your connection and try again.';
  }
  return message || 'Something went wrong. Please try again.';
}
