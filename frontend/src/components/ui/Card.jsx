import clsx from 'clsx';

export default function Card({ children, className, padding = true, hover = false }) {
  return (
    <div
      className={clsx(
        'rounded-2xl border border-warm-200 bg-white shadow-card',
        padding && 'p-4',
        hover && 'transition hover:shadow-card-hover',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action }) {
  return (
    <div className="flex items-start justify-between gap-3 mb-3">
      <div>
        {title && <h3 className="text-sm font-bold text-earth-800">{title}</h3>}
        {subtitle && <p className="text-xs text-earth-600 mt-0.5">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
