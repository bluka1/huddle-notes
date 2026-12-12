import { Navigate } from 'react-router-dom';
import { useSession } from './SessionProvider.jsx';

// Renders children only for a signed-in user; otherwise redirects to /login.
export default function ProtectedRoute({ children }) {
  const { session, loading } = useSession();
  if (loading) return <p className="loading">Loading…</p>;
  if (!session) return <Navigate to="/login" replace />;
  return children;
}

// The opposite: /login and /signup send signed-in users to /meetings.
export function PublicOnlyRoute({ children }) {
  const { session, loading } = useSession();
  if (loading) return <p className="loading">Loading…</p>;
  if (session) return <Navigate to="/meetings" replace />;
  return children;
}
