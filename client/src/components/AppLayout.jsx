// Header shown on every signed-in screen.
import { useCallback, useRef } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { useSession } from '../auth/SessionProvider.jsx';

export default function AppLayout() {
  const { user, signOut } = useSession();
  const navigate = useNavigate();

  // A page (the recorder) can register a guard that must approve "Log out" first.
  // Log out is not a plain navigation (it clears the session), so useBlocker alone can't catch it.
  const leaveGuard = useRef(null);
  const registerLeaveGuard = useCallback((guard) => { leaveGuard.current = guard; }, []);

  const doLogout = useCallback(async () => {
    await signOut();
    navigate('/login', { replace: true });
  }, [signOut, navigate]);

  function handleLogout() {
    if (leaveGuard.current) leaveGuard.current(doLogout);
    else doLogout();
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="container header-row">
          <Link to="/meetings" className="wordmark">Huddle Notes</Link>
          <nav className="header-right">
            <Link to="/meetings">Meetings</Link>
            {user && <span className="muted" data-testid="user-email">{user.email}</span>}
            <button type="button" className="btn" onClick={handleLogout} data-testid="logout-button">Log out</button>
          </nav>
        </div>
      </header>
      <main className="container main">
        <Outlet context={{ registerLeaveGuard }} />
      </main>
    </div>
  );
}
