import { moodOf } from './format';

// The child's mood as a coloured tag. No 'use client', so server pages can use it too.
export default function MoodPill({ mood }) {
  const { label, tone } = moodOf(mood);
  return <span className={tone ? `pill ${tone}` : 'pill'}>{label}</span>;
}
