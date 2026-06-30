import clsx from 'clsx';

const STATUS_STYLES = {
  MANQUANT: 'bg-stone-100 text-stone-700 border-stone-200',
  EXPIRE: 'bg-red-50 text-red-700 border-red-200',
  A_RENOUVELER: 'bg-amber-50 text-amber-800 border-amber-200',
  VALIDE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  default: 'bg-warm-100 text-earth-700 border-warm-200',
};

export default function Badge({ children, status, className }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        STATUS_STYLES[status] || STATUS_STYLES.default,
        className,
      )}
    >
      {children}
    </span>
  );
}
