import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function TitulaireRoute({ children }) {
  const { isTitulaire, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-earth-600">
        Chargement…
      </div>
    );
  }

  if (!isTitulaire) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
