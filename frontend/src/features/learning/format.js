export const SUBJECTS = ['Language', 'Numbers', 'Science', 'Art', 'Music', 'Movement', 'Social skills'];

// The four grades learning-service accepts, with the pill colour and what each one means.
export const GRADES = [
  { value: 'excellent', label: 'Excellent', tone: 'green', meaning: 'Does it alone and enjoys showing others.' },
  { value: 'very good', label: 'Very good', tone: 'green', meaning: 'Does it alone most of the time.' },
  { value: 'good', label: 'Good', tone: '', meaning: 'Does it with a little help.' },
  { value: 'needs practice', label: 'Needs practice', tone: 'pink', meaning: 'Is still learning it, and we try it again together.' },
];
export const gradeOf = (value) => GRADES.find((g) => g.value === value) || { label: value, tone: '' };

// "2026-12-16" -> "Wednesday 16 December". The day is plain text, so no time zone may move it,
// and the language is fixed so the server and the browser write the same.
export function formatLessonDay(day) {
  return new Date(day).toLocaleDateString('en-GB', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long' });
}

export function formatDate(value) {
  return new Date(value).toLocaleDateString('en-GB', { timeZone: 'Africa/Cairo', day: 'numeric', month: 'short', year: 'numeric' });
}
