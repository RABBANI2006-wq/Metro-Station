export default function Field({ form, name, label, as: Tag = 'input', children, ...props }) {
  const error = form.errors[name];
  return (
    <label className="field">
      <span>{label}</span>
      <Tag name={name} value={form.values[name]} onChange={form.onChange} onBlur={form.onBlur} aria-invalid={Boolean(error)} {...props}>{children}</Tag>
      {error && <em role="alert">{error}</em>}
    </label>
  );
}
