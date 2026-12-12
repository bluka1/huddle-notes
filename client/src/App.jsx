// Routes, set up as a data router so the recorder can block in-app navigation (useBlocker).
import { Navigate, Route, createBrowserRouter, createRoutesFromElements } from 'react-router-dom';
import ProtectedRoute, { PublicOnlyRoute } from './auth/ProtectedRoute.jsx';
import LoginPage from './auth/LoginPage.jsx';
import SignupPage from './auth/SignupPage.jsx';
import LandingPage from './marketing/LandingPage.jsx';
import AppLayout from './components/AppLayout.jsx';
import MeetingsPage from './pages/MeetingsPage.jsx';
import RecordPage from './pages/RecordPage.jsx';
import MeetingPage from './pages/MeetingPage.jsx';

const routes = createRoutesFromElements(
  <>
    <Route path="/" element={<LandingPage />} />
    <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
    <Route path="/signup" element={<PublicOnlyRoute><SignupPage /></PublicOnlyRoute>} />
    <Route element={<ProtectedRoute><AppLayout /></ProtectedRoute>}>
      <Route path="/meetings" element={<MeetingsPage />} />
      <Route path="/record" element={<RecordPage />} />
      <Route path="/meetings/:id" element={<MeetingPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </>
);

export const router = createBrowserRouter(routes, {
  future: {
    v7_relativeSplatPath: true,
    v7_fetcherPersist: true,
    v7_normalizeFormMethod: true,
    v7_partialHydration: true,
    v7_skipActionErrorRevalidation: true,
  },
});
