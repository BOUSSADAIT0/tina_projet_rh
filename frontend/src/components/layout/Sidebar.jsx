import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, FileText, ShieldCheck, Menu, X, Building2, LogOut, Upload, FolderOpen } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../context/AuthContext';
import Button from '../ui/Button';

const RH_NAV = [
  { to: '/dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { to: '/demarches', label: 'Démarches', icon: FileText },
  { to: '/titulaires', label: 'Titulaires', icon: ShieldCheck },
];

const TITULAIRE_NAV = [
  { to: '/mon-dossier', label: 'Mon dossier', icon: FolderOpen },
];

export default function Sidebar({ mobileOpen, onMobileClose }) {
  const { pathname } = useLocation();
  const { user, logout, isAdmin, isTitulaire } = useAuth();

  const roleLabels = {
    RH_ADMIN: 'Administrateur RH',
    MANAGER: 'Manager',
    READONLY: 'Lecture seule',
    TITULAIRE: 'Espace titulaire',
  };

  const navItems = isTitulaire ? TITULAIRE_NAV : RH_NAV;

  const content = (
    <>
      <div className="px-4 py-5 border-b border-warm-200">
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl bg-brand-600 p-2">
            <Building2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-sm font-bold text-earth-800 leading-tight">A3S</p>
            <p className="text-xs text-earth-600">{isTitulaire ? 'Mon espace' : 'Ressources humaines'}</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-1">
        {navItems.map(({ to, label, icon: Icon }) => {
          const active = pathname === to || (to === '/demarches' && pathname === '/suivi-rh');
          return (
            <Link
              key={to}
              to={to}
              onClick={onMobileClose}
              className={clsx(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-ring min-h-[44px]',
                active
                  ? 'bg-brand-50 text-brand-700 border border-brand-200'
                  : 'text-earth-700 hover:bg-warm-100',
              )}
            >
              <Icon className={clsx('w-5 h-5 shrink-0', active ? 'text-brand-600' : 'text-earth-600')} />
              {label}
            </Link>
          );
        })}
        {isAdmin && !isTitulaire && (
          <Link
            to="/admin/import"
            onClick={onMobileClose}
            className={clsx(
              'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition focus-ring min-h-[44px]',
              pathname === '/admin/import'
                ? 'bg-brand-50 text-brand-700 border border-brand-200'
                : 'text-earth-700 hover:bg-warm-100',
            )}
          >
            <Upload className={clsx('w-5 h-5 shrink-0', pathname === '/admin/import' ? 'text-brand-600' : 'text-earth-600')} />
            Import intelligent
          </Link>
        )}
      </nav>

      <div className="px-4 py-4 border-t border-warm-200 text-xs text-earth-600 space-y-2">
        <p className="font-semibold text-earth-700">A3S RH v1.1</p>
        {user && (
          <p className="text-earth-600 truncate">{user.email}</p>
        )}
        {user && (
          <p className="text-brand-700 font-medium">{roleLabels[user.role] || user.role}</p>
        )}
        <Button type="button" variant="ghost" size="sm" onClick={logout} className="w-full justify-start !px-0">
          <LogOut className="w-4 h-4" />
          Déconnexion
        </Button>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:w-60 md:flex-col md:shrink-0 border-r border-warm-200 bg-white h-full">
        {content}
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-earth-800/40 md:hidden"
          onClick={onMobileClose}
          aria-label="Fermer le menu"
        />
      )}

      {/* Mobile drawer */}
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-50 w-60 flex flex-col bg-white border-r border-warm-200 shadow-xl transition-transform md:hidden',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex justify-end p-2">
          <button
            type="button"
            onClick={onMobileClose}
            className="rounded-lg p-2 text-earth-600 hover:bg-warm-100 focus-ring"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        {content}
      </aside>
    </>
  );
}

export function MobileMenuButton({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="md:hidden rounded-xl p-2 text-earth-700 hover:bg-warm-100 focus-ring min-h-[44px] min-w-[44px] flex items-center justify-center"
      aria-label="Ouvrir le menu"
    >
      <Menu className="w-5 h-5" />
    </button>
  );
}
