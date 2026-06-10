import { Link } from 'react-router-dom';

export default function HomeCard({ title, description, to, icon: Icon, accent = 'blue' }) {
  const accents = {
    blue: 'border-blue-300 bg-gradient-to-br from-blue-50 to-white hover:border-blue-400',
    emerald: 'border-emerald-300 bg-gradient-to-br from-emerald-50 to-white hover:border-emerald-400',
  };

  return (
    <div className={`rounded-2xl border-2 p-6 shadow-sm transition hover:shadow-md ${accents[accent] || accents.blue}`}>
      <div className="flex items-start gap-4">
        {Icon && (
          <div className="rounded-xl bg-white border-2 border-slate-200 p-3 shadow-sm shrink-0">
            <Icon className="w-8 h-8 text-slate-700" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-black text-slate-900">{title}</h2>
          <p className="mt-2 text-sm font-medium text-slate-600 leading-relaxed">{description}</p>
          <Link
            to={to}
            className="inline-block mt-5 px-5 py-2.5 rounded-xl bg-green-500 text-white font-black text-sm hover:bg-green-600 transition shadow-sm"
          >
            Accéder
          </Link>
        </div>
      </div>
    </div>
  );
}
