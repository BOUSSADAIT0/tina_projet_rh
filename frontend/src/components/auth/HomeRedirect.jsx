import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function HomeRedirect() {
  const { isTitulaire, loading } = useAuth();
  if (loading) return null;
  return <Navigate to={isTitulaire ? '/mon-dossier' : '/dashboard'} replace />;
}
