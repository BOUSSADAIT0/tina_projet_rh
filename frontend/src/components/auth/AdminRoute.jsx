import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function AdminRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="p-8 text-center text-sm font-semibold text-earth-600">Chargement…</div>;
  }

  if (!user || user.role !== 'RH_ADMIN') {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
