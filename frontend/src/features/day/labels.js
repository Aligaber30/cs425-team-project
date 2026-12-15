// Words shown for the values meals-service and naps-service store.
export const MEAL_TYPES = [
  { value: 'breakfast', label: 'Breakfast' },
  { value: 'lunch', label: 'Lunch' },
  { value: 'snack', label: 'Snack' },
];

export const MEAL_AMOUNTS = [
  { value: 'all', label: 'Ate everything' },
  { value: 'most', label: 'Ate most' },
  { value: 'some', label: 'Ate some' },
  { value: 'none', label: 'Ate nothing' },
];

export const NAP_QUALITIES = [
  { value: 'restful', label: 'Restful' },
  { value: 'restless', label: 'Restless' },
  { value: 'short', label: 'Short' },
];

export const labelOf = (list, value) => list.find((x) => x.value === value)?.label || value;

// A pill colour for how much the child ate.
export const amountTone = (amount) => (amount === 'all' || amount === 'most' ? 'green' : amount === 'none' ? 'pink' : '');

// "1 h 20 min" or "35 min" between two moments (end defaults to now).
export function napLength(startedAt, endedAt, now = Date.now()) {
  const end = endedAt ? new Date(endedAt).getTime() : now;
  const minutes = Math.max(0, Math.round((end - new Date(startedAt).getTime()) / 60000));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h} h ${m} min` : `${m} min`;
}
