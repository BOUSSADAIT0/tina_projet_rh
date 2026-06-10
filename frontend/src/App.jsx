import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import SuiviRH from './pages/SuiviRH';
import SuiviTitulaires from './pages/SuiviTitulaires';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/demarches" element={<SuiviRH />} />
        <Route path="/suivi-rh" element={<Navigate to="/demarches" replace />} />
        <Route path="/titulaires" element={<SuiviTitulaires />} />
      </Routes>
    </Layout>
  );
}
