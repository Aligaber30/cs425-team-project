'use client';

import { useState } from 'react';
import FormField from '@/components/ui/FormField';
import styles from '@/features/attendance/attendance.module.css';

const EMPTY = { code: '', name: '', age: '', parentId: '', classroom: '', photoUrl: '' };

// A new code like "WWS-7K3Q9P". The admin can also type their own.
function newCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i += 1) out += letters[Math.floor(Math.random() * letters.length)];
  return `WWS-${out}`;
}

// The same rules children-service checks (CreateChildDto), so most mistakes are shown
// before anything is sent.
function validate(v) {
  const errors = {};
  if (!v.code.trim()) errors.code = 'Enter a QR code or press "New code".';
  if (!v.name.trim()) errors.name = "Enter the child's name.";
  const age = Number(v.age);
  if (!Number.isInteger(age) || age < 1 || age > 6) errors.age = 'Age must be between 1 and 6.';
  if (!v.parentId.trim()) errors.parentId = 'Choose the parent.';
  if (!v.classroom.trim()) errors.classroom = 'Enter the classroom.';
  return errors;
}

// Add or edit a child. `child` is the child being edited, or null for a new one.
// `parents` is the list from users-service; when it could not be loaded the admin can
// type the parent's id instead.
export default function ChildForm({ child, parents, parentsError, classrooms, onSave, onCancel }) {
  const [values, setValues] = useState(() =>
    child
      ? {
          code: child.code,
          name: child.name,
          age: String(child.age),
          parentId: child.parentId,
          classroom: child.classroom,
          photoUrl: child.photoUrl || '',
        }
      : { ...EMPTY, code: newCode() },
  );
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (key) => (e) => setValues((v) => ({ ...v, [key]: e.target.value }));
  const parentKnown = parents.some((p) => p.id === values.parentId);

  async function submit(e) {
    e.preventDefault();
    const found = validate(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setSaving(true);
    setSubmitError('');
    try {
      await onSave({
        code: values.code.trim(),
        name: values.name.trim(),
        age: Number(values.age),
        parentId: values.parentId.trim(),
        classroom: values.classroom.trim(),
        photoUrl: values.photoUrl.trim(),
      });
    } catch (err) {
      setSubmitError(err.message);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className={styles.formGrid}>
        <div>
          <FormField label="QR code" value={values.code} onChange={set('code')} error={errors.code} autoComplete="off" />
          <button type="button" className="button button-secondary button-small" onClick={() => setValues((v) => ({ ...v, code: newCode() }))}>
            New code
          </button>
        </div>
        <FormField label="Name" value={values.name} onChange={set('name')} error={errors.name} />
        <FormField label="Age" as="select" value={values.age} onChange={set('age')} error={errors.age}>
          <option value="">Choose…</option>
          {[1, 2, 3, 4, 5, 6].map((a) => (
            <option key={a} value={a}>
              {a}
            </option>
          ))}
        </FormField>
        {parents.length > 0 ? (
          <FormField label="Parent" as="select" value={values.parentId} onChange={set('parentId')} error={errors.parentId}>
            <option value="">Choose…</option>
            {!parentKnown && values.parentId ? <option value={values.parentId}>Unknown parent ({values.parentId})</option> : null}
            {parents.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.email})
              </option>
            ))}
          </FormField>
        ) : (
          <FormField
            label="Parent id"
            value={values.parentId}
            onChange={set('parentId')}
            error={errors.parentId || (parentsError ? 'The parent list could not be loaded. Type the parent’s id.' : 'No parent accounts yet. Type the parent’s id.')}
          />
        )}
        <FormField label="Classroom" value={values.classroom} onChange={set('classroom')} error={errors.classroom} list="classroom-options" />
        <datalist id="classroom-options">
          {classrooms.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <FormField label="Photo URL (optional)" type="url" value={values.photoUrl} onChange={set('photoUrl')} />
      </div>
      {submitError ? (
        <p className="form-error-box" role="alert">
          {submitError}
        </p>
      ) : null}
      <div className="row-actions">
        <button type="submit" className="button button-primary" disabled={saving}>
          {saving ? 'Saving…' : child ? 'Save changes' : 'Add child'}
        </button>
        <button type="button" className="button button-secondary" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </form>
  );
}
