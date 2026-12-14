'use client';

import { useState } from 'react';
import Icon from './Icon';

const MOMENTS = [
  { label: 'Arrival', icon: 'arrival', text: "Teachers scan your child's QR code at the door, and you get a check-in message." },
  { label: 'Meals', icon: 'meals', text: 'Each meal is logged with what your child ate.' },
  { label: 'Activities', icon: 'activities', text: 'Art, music and play, posted by the teacher as they happen.' },
  { label: 'Nap', icon: 'naps', text: 'Nap start and end times show up in the feed.' },
  { label: 'Pick-up', icon: 'day', text: 'The daily report and any grades are waiting for you.' },
];

export default function DayPicker() {
  const [active, setActive] = useState(0);
  return (
    <>
      <div className="day-chips">
        {MOMENTS.map((m, i) => (
          <button key={m.label} type="button" className="day-chip" aria-pressed={active === i} onClick={() => setActive(i)}>
            <Icon name={m.icon} size={16} />
            {m.label}
          </button>
        ))}
      </div>
      <p className="day-detail" aria-live="polite">{MOMENTS[active].text}</p>
    </>
  );
}
