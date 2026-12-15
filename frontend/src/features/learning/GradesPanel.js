'use client';

import { useState } from 'react';
import Panel from '@/components/ui/Panel';
import AsyncView from '@/components/ui/AsyncView';
import FormField from '@/components/ui/FormField';
import { apiFetch } from '@/lib/api';
import { useFetch } from '@/lib/useFetch';
import { friendlyError } from '@/features/attendance/format';
import ConfirmDelete from '@/features/activities/ConfirmDelete';
import styles from '@/features/activities/activities.module.css';
import { formatDate, GRADES, gradeOf, SUBJECTS } from './format';

const EMPTY = { childId: '', subject: '', grade: '', note: '' };

export default function GradesPanel() {
  const { data, loading, error, reload } = useFetch('learning', '/grades');
  // Names and classes: learning-service only stores the child's id.
  const kids = useFetch('children', '/children');
  const [notice, setNotice] = useState('');

  const grades = Array.isArray(data) ? data : [];
  const children = [...(Array.isArray(kids.data) ? kids.data : [])].sort((a, b) => a.name.localeCompare(b.name));
  const nameOf = (id) => children.find((c) => c._id === id)?.name || 'Unknown child';

  return (
    <>
      {notice ? (
        <p className={`form-success-box ${styles.notice}`} role="status">
          {notice}
        </p>
      ) : null}
      <Panel title="Grade a child">
        <AsyncView
          loading={kids.loading}
          error={kids.error ? friendlyError({ message: kids.error }, 'children-service') : ''}
          onRetry={kids.reload}
          isEmpty={children.length === 0}
          emptyTitle="No children yet"
          emptyText="When an admin adds a child, you can grade them here."
        >
          <GradeForm
            childList={children}
            onSaved={(grade) => {
              setNotice(`${nameOf(grade.childId)}'s grade in ${grade.subject} was saved.`);
              reload();
            }}
          />
        </AsyncView>
      </Panel>

      <Panel title="Latest grades" tone="plain">
        <AsyncView
          loading={(loading && !data) || kids.loading}
          error={error ? friendlyError({ message: error }, 'learning-service') : ''}
          onRetry={reload}
          isEmpty={grades.length === 0}
          emptyTitle="No grades yet"
          emptyText="Grades you save appear here and on the parent's Grades page."
        >
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Child</th>
                  <th>Subject</th>
                  <th>Grade</th>
                  <th>Note</th>
                  <th>Date</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {grades.map((g) => (
                  <tr key={g._id}>
                    <td>{nameOf(g.childId)}</td>
                    <td>{g.subject}</td>
                    <td>
                      <span className={`pill ${gradeOf(g.grade).tone} ${styles.nowrap}`}>{gradeOf(g.grade).label}</span>
                    </td>
                    <td>{g.note || '—'}</td>
                    <td className={styles.nowrap}>{formatDate(g.createdAt)}</td>
                    <td>
                      <div className={`row-actions ${styles.nowrap}`}>
                        <ConfirmDelete
                          service="learning"
                          path={`/grades/${g._id}`}
                          onDeleted={() => {
                            setNotice('The grade was deleted.');
                            reload();
                          }}
                        />
                      </div>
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

function GradeForm({ childList, onSaved }) {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    const found = {};
    if (!values.childId) found.childId = 'Choose a child.';
    if (!values.subject.trim()) found.subject = 'Enter a subject.';
    if (!values.grade) found.grade = 'Choose a grade.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setSubmitError('');
    try {
      const grade = await apiFetch('learning', '/grades', { method: 'POST', body: JSON.stringify(values) });
      setValues(EMPTY);
      onSaved(grade);
    } catch (err) {
      setSubmitError(friendlyError(err, 'learning-service'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className={styles.formGrid}>
        <FormField label="Child" as="select" value={values.childId} onChange={set('childId')} error={errors.childId}>
          <option value="">Choose…</option>
          {childList.map((c) => (
            <option key={c._id} value={c._id}>
              {c.name} ({c.classroom})
            </option>
          ))}
        </FormField>
        <FormField label="Subject" value={values.subject} onChange={set('subject')} error={errors.subject} maxLength={40} list="grade-subjects" />
        <FormField label="Grade" as="select" value={values.grade} onChange={set('grade')} error={errors.grade}>
          <option value="">Choose…</option>
          {GRADES.map((g) => (
            <option key={g.value} value={g.value}>
              {g.label}
            </option>
          ))}
        </FormField>
        <FormField label="Note for the parent (optional)" value={values.note} onChange={set('note')} maxLength={300} />
        <datalist id="grade-subjects">
          {SUBJECTS.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </div>
      {submitError ? (
        <p className="form-error-box" role="alert">
          {submitError}
        </p>
      ) : null}
      <button type="submit" className="button button-primary" disabled={saving}>
        {saving ? 'Saving…' : 'Save grade'}
      </button>
    </form>
  );
}
