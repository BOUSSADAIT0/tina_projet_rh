export default function PageHeader({ title, subtitle, action, className = '' }) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-4 mb-6 ${className}`}>
      <div>
        <h1 className="text-2xl font-bold text-earth-800">{title}</h1>
        {subtitle && <p className="text-sm text-earth-600 mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
