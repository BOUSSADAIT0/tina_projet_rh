import clsx from 'clsx';

export default function Input({ label, className, id, ...props }) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={inputId} className="block text-xs font-semibold text-earth-600">
          {label}
        </label>
      )}
      <input
        id={inputId}
        className={clsx(
          'w-full rounded-xl border border-warm-200 bg-white px-3 py-2.5 text-sm text-earth-800',
          'placeholder:text-stone-400 focus-ring',
          className,
        )}
        {...props}
      />
    </div>
  );
}

export function Select({ label, children, className, id, ...props }) {
  const selectId = id || label?.toLowerCase().replace(/\s+/g, '-');
  return (
    <div className="space-y-1">
      {label && (
        <label htmlFor={selectId} className="block text-xs font-semibold text-earth-600">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={clsx(
          'w-full rounded-xl border border-warm-200 bg-white px-3 py-2.5 text-sm text-earth-800 focus-ring',
          className,
        )}
        {...props}
      >
        {children}
      </select>
    </div>
  );
}
