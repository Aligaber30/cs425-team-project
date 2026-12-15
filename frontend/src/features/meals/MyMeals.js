'use client';

import { useState } from 'react';
import Panel from '@/components/ui/Panel';
import AsyncView from '@/components/ui/AsyncView';
import { getSession } from '@/lib/auth';
import { useFetch } from '@/lib/useFetch';
import { formatDay, formatTime, friendlyError } from '@/features/attendance/format';
import { amountTone, labelOf, MEAL_AMOUNTS, MEAL_TYPES } from '@/features/day/labels';

// The parent's own part of parent/meals: their children (children-service) and the chosen
// child's meals (meals-service), newest first. children-service and meals-service both check
// the parent's token, so a parent only ever gets their own children's meals.
export default function MyMeals() {
  const [session] = useState(() => getSession());
  const kids = useFetch('children', `/children/parent/${encodeURIComponent(session?.userId || '')}`);
  const children = Array.isArray(kids.data) ? kids.data : [];
  const [chosenId, setChosenId] = useState('');
  const chosen = children.find((c) => c._id === chosenId) || children[0];

  return (
    <AsyncView
      loading={kids.loading}
      error={kids.error ? friendlyError({ message: kids.error }, 'children-service') : ''}
      onRetry={kids.reload}
      isEmpty={children.length === 0}
      emptyTitle="No children yet"
      emptyText="When the nursery registers your child, their meals appear here."
    >
      {children.length > 1 ? (
        <div className="day-chips" role="group" aria-label="Choose a child">
          {children.map((c) => (
            <button key={c._id} type="button" className="day-chip" aria-pressed={chosen?._id === c._id} onClick={() => setChosenId(c._id)}>
              {c.name}
            </button>
          ))}
        </div>
      ) : null}
      {chosen ? <ChildMeals key={chosen._id} child={chosen} /> : null}
    </AsyncView>
  );
}

function ChildMeals({ child }) {
  const { data, loading, error, reload } = useFetch('meals', `/meals/child/${encodeURIComponent(child._id)}`);
  const meals = Array.isArray(data) ? data : [];
  return (
    <Panel title={`${child.name}'s meals`}>
      <AsyncView
        loading={loading}
        error={error ? friendlyError({ message: error }, 'meals-service') : ''}
        onRetry={reload}
        isEmpty={meals.length === 0}
        emptyTitle="No meals yet"
        emptyText={`${child.name}'s meals appear here after the teacher logs the first one.`}
      >
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Day</th>
                <th>Time</th>
                <th>Meal</th>
                <th>Food</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              {meals.map((m) => (
                <tr key={m._id}>
                  <td>{formatDay(m.eatenAt)}</td>
                  <td>{formatTime(m.eatenAt)}</td>
                  <td>{labelOf(MEAL_TYPES, m.mealType)}</td>
                  <td>{m.food}</td>
                  <td>
                    <span className={`pill ${amountTone(m.amount)}`}>{labelOf(MEAL_AMOUNTS, m.amount)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </AsyncView>
    </Panel>
  );
}
