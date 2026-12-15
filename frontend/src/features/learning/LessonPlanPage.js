'use client';

import { useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import { EmptyState, ErrorState } from '@/components/ui/States';
import { formatLessonDay } from './format';

// Parent: the lessons of the next 7 days for every class. The page is built in the background
// (see app/parent/lessons/page.js); only choosing a class happens in the browser.
export default function LessonPlanPage({ lessons, failed, builtAt }) {
  const [classroom, setClassroom] = useState('all');
  const classrooms = [...new Set(lessons.map((l) => l.classroom))].sort();
  const shown = lessons.filter((l) => classroom === 'all' || l.classroom === classroom);
  const days = [...new Set(shown.map((l) => l.day))];

  return (
    <>
      <PageHeader title="Lesson plan" subtitle="What every class is learning over the next 7 days" />
      {classrooms.length > 1 ? (
        <div className="filter-chips" role="group" aria-label="Filter by class">
          {['all', ...classrooms].map((c) => (
            <button key={c} type="button" className="day-chip" aria-pressed={classroom === c} onClick={() => setClassroom(c)}>
              {c === 'all' ? 'All classes' : c}
            </button>
          ))}
        </div>
      ) : null}

      {failed ? (
        <Panel>
          <ErrorState message="The lesson plan is not available right now. Please check again in a minute." />
        </Panel>
      ) : days.length === 0 ? (
        <Panel>
          <EmptyState title="No lessons planned yet" text="The teachers' plans for the next 7 days appear here." />
        </Panel>
      ) : (
        days.map((day) => (
          <Panel key={day} title={formatLessonDay(day)}>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Class</th>
                    <th>Subject</th>
                    <th>Lesson</th>
                    <th>Teacher</th>
                  </tr>
                </thead>
                <tbody>
                  {shown
                    .filter((l) => l.day === day)
                    .map((l, i) => (
                      <tr key={i}>
                        <td>{l.classroom}</td>
                        <td>{l.subject}</td>
                        <td>
                          <strong>{l.title}</strong>
                          {l.description ? <p>{l.description}</p> : null}
                        </td>
                        <td>{l.teacherName}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </Panel>
        ))
      )}
      <p className="staff-built">Plan updated at {builtAt}</p>
    </>
  );
}
