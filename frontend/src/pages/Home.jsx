import { FileText, ShieldCheck } from 'lucide-react';
import HomeCard from '../components/HomeCard';

export default function Home() {
  return (
    <div className="flex-1 overflow-y-auto p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-black text-slate-900">Bienvenue</h2>
          <p className="mt-2 text-sm font-bold text-slate-600">
            Choisissez le parcours de suivi adapté à votre besoin
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <HomeCard
            title="Démarches titre de séjour"
            description="Suivi des salariés en cours de régularisation et d'obtention de leur titre de séjour."
            to="/demarches"
            icon={FileText}
            accent="blue"
          />
          <HomeCard
            title="Suivi après obtention du titre"
            description="Gestion des documents et renouvellements des salariés disposant déjà d'un titre de séjour."
            to="/titulaires"
            icon={ShieldCheck}
            accent="emerald"
          />
        </div>
      </div>
    </div>
  );
}
