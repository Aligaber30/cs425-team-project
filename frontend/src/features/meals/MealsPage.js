'use client';

import { useState } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Panel from '@/components/ui/Panel';
import StatTile from '@/components/ui/StatTile';
import AsyncView from '@/components/ui/AsyncView';
import FormField from '@/components/ui/FormField';
import { apiFetch } from '@/lib/api';
import { useFetch } from '@/lib/useFetch';
import { formatTime, friendlyError, todayYmd } from '@/features/attendance/format';
import { amountTone, labelOf, MEAL_AMOUNTS, MEAL_TYPES } from '@/features/day/labels';

const EMPTY = { childId: '', mealType: 'lunch', food: '', amount: 'all', notes: '' };

// teacher/meals (CSR): a teacher logs what a child ate and sees today's meals.
// Children come from children-service, meals are saved in meals-service.
export default function MealsPage() {
  const kids = useFetch('children', '/children');
  const meals = useFetch('meals', `/meals?date=${todayYmd()}`);
  const children = Array.isArray(kids.data) ? kids.data : [];
  const rows = Array.isArray(meals.data) ? meals.data : [];
  const nameOf = (id) => children.find((c) => c._id === id)?.name || 'Unknown child';

  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saved, setSaved] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const found = {};
    if (!values.childId) found.childId = 'Choose the child.';
    if (!values.food.trim()) found.food = 'Write what the child ate.';
    setErrors(found);
    setSaved('');
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setSubmitError('');
    try {
      await apiFetch('meals', '/meals', {
        method: 'POST',
        body: JSON.stringify({ ...values, food: values.food.trim(), notes: values.notes.trim() || undefined }),
      });
      setSaved(`${nameOf(values.childId)}'s ${labelOf(MEAL_TYPES, values.mealType).toLowerCase()} was saved. The parent sees it within seconds.`);
      setValues((v) => ({ ...EMPTY, childId: v.childId }));
      meals.reload();
    } catch (err) {
      setSubmitError(friendlyError(err, 'meals-service'));
    } finally {
      setSaving(false);
    }
  }

  async function remove(meal) {
    if (!window.confirm(`Delete ${nameOf(meal.childId)}'s ${labelOf(MEAL_TYPES, meal.mealType).toLowerCase()}?`)) return;
    try {
      await apiFetch('meals', `/meals/${meal._id}`, { method: 'DELETE' });
      meals.reload();
    } catch (err) {
      setSubmitError(friendlyError(err, 'meals-service'));
    }
  }

  const count = (type) => rows.filter((m) => m.mealType === type).length;

  return (
    <>
      <PageHeader title="Meals" subtitle="Log what each child ate. Parents see it live on their phone." />

      <div className="stat-tiles">
        <StatTile value={count('breakfast')} label="Breakfasts today" />
        <StatTile value={count('lunch')} label="Lunches today" />
        <StatTile value={count('snack')} label="Snacks today" />
      </div>

      <Panel title="Log a meal">
        <AsyncView
          loading={kids.loading}
          error={kids.error ? friendlyError({ message: kids.error }, 'children-service') : ''}
          onRetry={kids.reload}
          isEmpty={children.length === 0}
          emptyTitle="No children yet"
          emptyText="An admin adds children first, then you can log their meals."
        >
          <form className="form-card" onSubmit={submit} noValidate>
            <FormField label="Child" as="select" value={values.childId} onChange={set('childId')} error={errors.childId}>
              <option value="">Choose…</option>
              {children.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.classroom})
                </option>
              ))}
            </FormField>
            <FormField label="Meal" as="select" value={values.mealType} onChange={set('mealType')}>
              {MEAL_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </FormField>
            <FormField label="What was served" value={values.food} onChange={set('food')} error={errors.food} maxLength={200} />
            <FormField label="How much did they eat" as="select" value={values.amount} onChange={set('amount')}>
              {MEAL_AMOUNTS.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </FormField>
            <FormField label="Notes (optional)" as="textarea" value={values.notes} onChange={set('notes')} maxLength={500} />
            {submitError ? <p className="form-error-box" role="alert">{submitError}</p> : null}
            {saved ? <p className="form-success-box" role="status">{saved}</p> : null}
            <button type="submit" className="button button-primary" disabled={saving}>
              {saving ? 'Saving…' : 'Save meal'}
            </button>
          </form>
        </AsyncView>
      </Panel>

      <Panel title="Today's meals">
        <AsyncView
          loading={meals.loading}
          error={meals.error ? friendlyError({ message: meals.error }, 'meals-service') : ''}
          onRetry={meals.reload}
          isEmpty={rows.length === 0}
          emptyTitle="No meals logged today"
          emptyText="The first meal you save shows up here."
        >
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Child</th>
                  <th>Meal</th>
                  <th>Food</th>
                  <th>Amount</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((m) => (
                  <tr key={m._id}>
                    <td>{formatTime(m.eatenAt)}</td>
                    <td>{nameOf(m.childId)}</td>
                    <td>{labelOf(MEAL_TYPES, m.mealType)}</td>
                    <td>{m.food}</td>
                    <td>
                      <span className={`pill ${amountTone(m.amount)}`}>{labelOf(MEAL_AMOUNTS, m.amount)}</span>
                    </td>
                    <td>
                      <button type="button" className="button button-secondary button-small" onClick={() => remove(m)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AsyncView>
      </Panel>
    </>
  );
}
