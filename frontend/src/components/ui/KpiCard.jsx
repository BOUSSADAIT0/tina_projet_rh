import clsx from 'clsx';

const accents = {
  orange: 'border-brand-200 bg-gradient-to-br from-brand-50 to-white',
  amber: 'border-amber-200 bg-gradient-to-br from-amber-50 to-white',
  emerald: 'border-emerald-200 bg-gradient-to-br from-emerald-50 to-white',
  red: 'border-red-200 bg-gradient-to-br from-red-50 to-white',
  stone: 'border-warm-200 bg-gradient-to-br from-warm-100 to-white',
};

export default function KpiCard({
  label,
  value,
  icon: Icon,
  accent = 'orange',
  onClick,
  active,
  className,
}) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={clsx(
        'rounded-2xl border p-4 text-left transition shadow-card',
        accents[accent] || accents.orange,
        onClick && 'hover:shadow-card-hover focus-ring cursor-pointer',
        active && 'ring-2 ring-brand-500 ring-offset-2',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-2xl font-bold text-earth-800">{value ?? 0}</p>
          <p className="text-xs font-semibold text-earth-600 mt-1 leading-snug">{label}</p>
        </div>
        {Icon && (
          <div className="rounded-xl bg-white/80 border border-warm-200 p-2 shrink-0">
            <Icon className="w-5 h-5 text-brand-600" />
          </div>
        )}
      </div>
    </Tag>
  );
}
