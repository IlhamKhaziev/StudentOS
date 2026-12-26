import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from '../components/layout/AppLayout';
import ErrorBoundary from '../components/ui/ErrorBoundary';
import Spinner from '../components/ui/Spinner';

const DashboardPage = lazy(() => import('../modules/dashboard/DashboardPage'));
const StudyPage = lazy(() => import('../modules/study/StudyPage'));
const FilesPage = lazy(() => import('../modules/files/FilesPage'));
const FinancePage = lazy(() => import('../modules/finance/FinancePage'));
const CareerPage = lazy(() => import('../modules/career/CareerPage'));

// Каждый модуль — в своём ErrorBoundary: падение одного не ломает навигацию и остальные модули.
function Module({ children }) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<Spinner />}>{children}</Suspense>
    </ErrorBoundary>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Module><DashboardPage /></Module>} />
        <Route path="study" element={<Module><StudyPage /></Module>} />
        <Route path="files" element={<Module><FilesPage /></Module>} />
        <Route path="finance" element={<Module><FinancePage /></Module>} />
        <Route path="career" element={<Module><CareerPage /></Module>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
