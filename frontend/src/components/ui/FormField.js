// A label, an input and an error message that belong together. Every form uses this.
// <FormField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} error={errors.email} />
export default function FormField({ label, error, id, as = 'input', children, ...inputProps }) {
  const fieldId = id || `f-${String(label).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const Control = as;
  return (
    <div className="form-field">
      <label htmlFor={fieldId}>{label}</label>
      <Control id={fieldId} className="field" aria-invalid={error ? 'true' : undefined} aria-describedby={error ? `${fieldId}-error` : undefined} {...inputProps}>
        {children}
      </Control>
      {error ? <p id={`${fieldId}-error`} className="form-error">{error}</p> : null}
    </div>
  );
}
