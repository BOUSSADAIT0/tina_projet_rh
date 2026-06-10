import { Link, useLocation } from 'react-router-dom';
import { Home, FileText, ShieldCheck } from 'lucide-react';
import clsx from 'clsx';

const MODULES = {
  '/': { title: 'RH • Suivi des dossiers', subtitle: 'Choisissez votre parcours de suivi' },
  '/demarches': { title: 'Démarches titre de séjour', subtitle: 'Étapes • Documents • Commentaires • Relances' },
  '/suivi-rh': { title: 'Démarches titre de séjour', subtitle: 'Étapes • Documents • Commentaires • Relances' },
  '/titulaires': { title: 'Suivi après obtention du titre', subtitle: 'Documents • Renouvellements • Alertes' },
};

export default function Layout({ children }) {
  const { pathname } = useLocation();
  const info = MODULES[pathname] || MODULES['/'];
  const isHome = pathname === '/';

  return (
    <div className="min-h-full flex flex-col">
      <header className="bg-gradient-to-r from-slate-900 to-blue-600 text-white px-4 py-4 shadow-lg">
        <div className="flex flex-wrap items-center gap-3">
          {!isHome && (
            <Link
              to="/"
              className="flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-sm font-bold transition"
              title="Retour à l'accueil"
            >
              <Home className="w-4 h-4" />
              Accueil
            </Link>
          )}
          <div className="flex-1 min-w-0">
            <h1 className="text-xl font-black">{info.title}</h1>
            <p className="text-sm font-bold text-white/85">{info.subtitle}</p>
          </div>
          {!isHome && (
            <nav className="flex gap-2">
              <Link
                to="/demarches"
                className={clsx(
                  'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold transition',
                  pathname === '/demarches' || pathname === '/suivi-rh'
                    ? 'bg-white text-slate-900'
                    : 'bg-white/15 hover:bg-white/25',
                )}
              >
                <FileText className="w-4 h-4" />
                <span className="hidden sm:inline">Démarches</span>
              </Link>
              <Link
                to="/titulaires"
                className={clsx(
                  'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-bold transition',
                  pathname === '/titulaires'
                    ? 'bg-white text-slate-900'
                    : 'bg-white/15 hover:bg-white/25',
                )}
              >
                <ShieldCheck className="w-4 h-4" />
                <span className="hidden sm:inline">Titulaires</span>
              </Link>
            </nav>
          )}
        </div>
      </header>
      <main className="flex-1 overflow-hidden">{children}</main>
    </div>
  );
}
