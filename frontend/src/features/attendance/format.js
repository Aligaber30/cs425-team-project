// Small helpers shared by the attendance pages.

// Today as YYYY-MM-DD in the browser's time zone, for GET /attendance?date=...
export function todayYmd(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function formatTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatDay(value) {
  return new Date(value).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
}

// One record's state in plain words, with the pill colour to show it in.
//   absent                       -> "Absent" (pink)
//   checked in, not checked out  -> "At nursery" (green)
//   checked in and out           -> "Picked up"
//   present without a check-in   -> "Not arrived yet"
//   no record at all (today)     -> "Not arrived yet"
export function recordStatus(record) {
  if (!record) return { label: 'Not arrived yet', tone: '' };
  if (record.status === 'absent') return { label: 'Absent', tone: 'pink' };
  if (record.checkInTime && !record.checkOutTime) return { label: 'At nursery', tone: 'green' };
  if (record.checkOutTime) return { label: 'Picked up', tone: '' };
  return { label: 'Not arrived yet', tone: '' };
}

// Counts for the stat tiles.
export function countDay(records) {
  return {
    here: records.filter((r) => r.status === 'present' && r.checkInTime && !r.checkOutTime).length,
    pickedUp: records.filter((r) => r.checkOutTime).length,
    absent: records.filter((r) => r.status === 'absent').length,
  };
}

// True when a child has not been checked in today and is not marked absent: a teacher may mark them absent.
export function canMarkAbsent(record) {
  return !record || (record.status === 'present' && !record.checkInTime);
}

// Turns a technical error into a sentence the user can act on.
export function friendlyError(err, service = 'the server') {
  const message = err?.message || '';
  if (message === 'Failed to fetch' || message === 'Load failed' || message.includes('NetworkError')) {
    return `We could not reach ${service}. Please check it is running and try again.`;
  }
  return message || 'Something went wrong. Please try again.';
}
