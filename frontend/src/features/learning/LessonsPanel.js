'use client';

import { useState } from 'react';
import Panel from '@/components/ui/Panel';
import AsyncView from '@/components/ui/AsyncView';
import FormField from '@/components/ui/FormField';
import { apiFetch } from '@/lib/api';
import { useFetch } from '@/lib/useFetch';
import { friendlyError, todayYmd } from '@/features/attendance/format';
import ConfirmDelete from '@/features/activities/ConfirmDelete';
import { useClassrooms } from '@/features/activities/useClassrooms';
import styles from '@/features/activities/activities.module.css';
import { formatLessonDay, SUBJECTS } from './format';

export default function LessonsPanel() {
  const { data, loading, error, reload } = useFetch('learning', '/lessons');
  const [editing, setEditing] = useState(null); // null = a new lesson
  const [formKey, setFormKey] = useState(0); // a new key gives an empty form
  const [notice, setNotice] = useState('');
  const lessons = Array.isArray(data) ? data : [];

  return (
    <>
      {notice ? (
        <p className={`form-success-box ${styles.notice}`} role="status">
          {notice}
        </p>
      ) : null}
      <Panel title={editing ? `Edit ${editing.title}` : 'Plan a lesson'}>
        <LessonForm
          key={editing?._id || formKey}
          lesson={editing}
          onCancel={() => setEditing(null)}
          onSaved={(text) => {
            setNotice(text);
            setEditing(null);
            setFormKey((k) => k + 1);
            reload();
          }}
        />
      </Panel>

      <Panel title="Planned lessons" tone="plain">
        <AsyncView
          loading={loading && !data}
          error={error ? friendlyError({ message: error }, 'learning-service') : ''}
          onRetry={reload}
          isEmpty={lessons.length === 0}
          emptyTitle="No lessons yet"
          emptyText="Plan the first one above. Parents see the next 7 days."
        >
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Day</th>
                  <th>Class</th>
                  <th>Subject</th>
                  <th>Lesson</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {lessons.map((l) => (
                  <tr key={l._id}>
                    <td className={styles.nowrap}>{formatLessonDay(l.day)}</td>
                    <td>{l.classroom}</td>
                    <td>{l.subject}</td>
                    <td>{l.title}</td>
                    <td>
                      <div className={`row-actions ${styles.nowrap}`}>
                        <button
                          type="button"
                          className="button button-secondary button-small"
                          onClick={() => {
                            setNotice('');
                            setEditing(l);
                            window.scrollTo({ top: 0 });
                          }}
                        >
                          Edit
                        </button>
                        <ConfirmDelete
                          service="learning"
                          path={`/lessons/${l._id}`}
                          onDeleted={() => {
                            setNotice(`${l.title} was deleted.`);
                            if (editing?._id === l._id) setEditing(null);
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

function LessonForm({ lesson, onSaved, onCancel }) {
  const rooms = useClassrooms();
  const [values, setValues] = useState({
    classroom: lesson?.classroom || '',
    day: lesson?.day || todayYmd(),
    subject: lesson?.subject || '',
    title: lesson?.title || '',
    description: lesson?.description || '',
  });
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));
  const classroom = values.classroom || rooms.first;
  // The class of an old lesson stays choosable when no child is in it any more.
  const classrooms = [...new Set([...rooms.classrooms, ...(classroom ? [classroom] : [])])];

  async function submit(e) {
    e.preventDefault();
    const found = {};
    if (!values.day) found.day = 'Choose a day.';
    if (!values.subject.trim()) found.subject = 'Enter a subject.';
    if (!values.title.trim()) found.title = 'Enter what the class will learn.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setSubmitError('');
    try {
      await apiFetch('learning', lesson ? `/lessons/${lesson._id}` : '/lessons', {
        method: lesson ? 'PATCH' : 'POST',
        body: JSON.stringify({ ...values, classroom }),
      });
      onSaved(`${values.title.trim()} was ${lesson ? 'updated' : 'added'}.`);
    } catch (err) {
      setSubmitError(friendlyError(err, 'learning-service'));
      setSaving(false);
    }
  }

  return (
    <AsyncView
      loading={rooms.loading}
      error={rooms.error ? friendlyError({ message: rooms.error }, 'children-service') : ''}
      onRetry={rooms.reload}
      isEmpty={classrooms.length === 0}
      emptyTitle="No classes yet"
      emptyText="When an admin adds children, their classes appear here."
    >
      <form onSubmit={submit} noValidate>
        <div className={styles.formGrid}>
          <FormField label="Class" as="select" value={classroom} onChange={set('classroom')}>
            {classrooms.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </FormField>
          <FormField label="Day" type="date" value={values.day} onChange={set('day')} error={errors.day} />
          <FormField label="Subject" value={values.subject} onChange={set('subject')} error={errors.subject} maxLength={40} list="lesson-subjects" />
          <FormField label="Lesson" value={values.title} onChange={set('title')} error={errors.title} maxLength={80} placeholder="Counting to ten" />
          <FormField label="Details (optional)" value={values.description} onChange={set('description')} maxLength={500} />
          <datalist id="lesson-subjects">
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
        <div className="row-actions">
          <button type="submit" className="button button-primary" disabled={saving}>
            {saving ? 'Saving…' : lesson ? 'Save changes' : 'Add lesson'}
          </button>
          {lesson ? (
            <button type="button" className="button button-secondary" onClick={onCancel} disabled={saving}>
              Cancel
            </button>
          ) : null}
        </div>
      </form>
    </AsyncView>
  );
}
