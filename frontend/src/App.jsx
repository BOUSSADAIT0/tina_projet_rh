import { Routes, Route, Navigate } from 'react-router-dom';
import AppShell from './components/layout/AppShell';
import ProtectedRoute from './components/auth/ProtectedRoute';
import RhStaffRoute from './components/auth/RhStaffRoute';
import TitulaireRoute from './components/auth/TitulaireRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import SuiviRH from './pages/SuiviRH';
import SuiviTitulaires from './pages/SuiviTitulaires';
import FichePersonnel from './pages/FichePersonnel';
import MonDossier from './pages/MonDossier';
import ImportReview from './pages/ImportReview';
import AdminRoute from './components/auth/AdminRoute';
import HomeRedirect from './components/auth/HomeRedirect';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/*"
        element={(
          <ProtectedRoute>
            <AppShell>
              <Routes>
                <Route path="/" element={<HomeRedirect />} />
                <Route
                  path="/mon-dossier"
                  element={(
                    <TitulaireRoute>
                      <MonDossier />
                    </TitulaireRoute>
                  )}
                />
                <Route
                  path="/dashboard"
                  element={(
                    <RhStaffRoute>
                      <Dashboard />
                    </RhStaffRoute>
                  )}
                />
                <Route
                  path="/demarches"
                  element={(
                    <RhStaffRoute>
                      <SuiviRH />
                    </RhStaffRoute>
                  )}
                />
                <Route path="/suivi-rh" element={<Navigate to="/demarches" replace />} />
                <Route
                  path="/titulaires"
                  element={(
                    <RhStaffRoute>
                      <SuiviTitulaires />
                    </RhStaffRoute>
                  )}
                />
                <Route
                  path="/personnel/:id"
                  element={(
                    <RhStaffRoute>
                      <FichePersonnel />
                    </RhStaffRoute>
                  )}
                />
                <Route
                  path="/admin/import"
                  element={(
                    <RhStaffRoute>
                      <AdminRoute>
                        <ImportReview />
                      </AdminRoute>
                    </RhStaffRoute>
                  )}
                />
              </Routes>
            </AppShell>
          </ProtectedRoute>
        )}
      />
    </Routes>
  );
}
