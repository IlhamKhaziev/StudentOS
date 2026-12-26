// Общие элементы форм модуля «Карьера».
export const inputClass =
  'w-full rounded-xl border border-line bg-app px-3 py-2 text-sm placeholder:text-muted/70 focus:border-brand focus:outline-none';
export const labelClass = 'mb-1 block text-xs font-medium text-muted';

export function Field({ id, label, error, children, className = '' }) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={id} className={labelClass}>{label}</label>
      {children}
      {error && <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

export function TextInput({ id, value, onChange, maxLength = 200, type = 'text', ...rest }) {
  return <input id={id} type={type} value={value} maxLength={maxLength} onChange={(e) => onChange(e.target.value)} className={inputClass} {...rest} />;
}
