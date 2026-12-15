'use client';

import { useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import GradesPanel from './GradesPanel';
import LessonsPanel from './LessonsPanel';

// Teacher: plan lessons (parents see them in the lesson plan) and grade children.
export default function LessonsPage() {
  const [tab, setTab] = useState('lessons');
  return (
    <>
      <PageHeader title="Lessons and grades" subtitle="Plan what the class learns and record how each child is doing" />
      <div className="filter-chips" role="group" aria-label="Choose what to work on">
        <button type="button" className="day-chip" aria-pressed={tab === 'lessons'} onClick={() => setTab('lessons')}>
          Lessons
        </button>
        <button type="button" className="day-chip" aria-pressed={tab === 'grades'} onClick={() => setTab('grades')}>
          Grades
        </button>
      </div>
      {tab === 'lessons' ? <LessonsPanel /> : <GradesPanel />}
    </>
  );
}
