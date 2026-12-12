// Holds the logged-in session. The JWT lives in localStorage and is
// validated with GET /auth/me on page load.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/client.js';

const TOKEN_KEY = 'huddle_notes_token';
const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [accessToken, setAccessToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(localStorage.getItem(TOKEN_KEY)));

  const saveSession = useCallback((token, nextUser) => {
    localStorage.setItem(TOKEN_KEY, token);
    setAccessToken(token);
    setUser(nextUser);
  }, []);

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setAccessToken(null);
    setUser(null);
  }, []);

  // Validate a stored token once on load.
  useEffect(() => {
    const stored = localStorage.getItem(TOKEN_KEY);
    if (!stored) return;
    authApi
      .me(stored)
      .then((data) => setUser(data.user))
      .catch((err) => {
        // Only a 401 means the token is bad. A network error keeps the session.
        if (err.status === 401) clearSession();
      })
      .finally(() => setLoading(false));
  }, [clearSession]);

  const signIn = useCallback(async (email, password) => {
    const data = await authApi.login(email, password);
    saveSession(data.access_token, data.user);
  }, [saveSession]);

  const signUp = useCallback(async (name, email, password) => {
    const data = await authApi.signup(name, email, password);
    saveSession(data.access_token, data.user);
  }, [saveSession]);

  // Revoke on the server, then clear locally even if the call failed.
  const signOut = useCallback(async () => {
    try {
      if (accessToken) await authApi.logout(accessToken);
    } catch {
      // ignore: the token is cleared below either way
    }
    clearSession();
  }, [accessToken, clearSession]);

  const value = useMemo(
    () => ({
      session: accessToken ? { accessToken, user } : null,
      user,
      accessToken,
      loading,
      signIn,
      signUp,
      signOut,
      handleUnauthorized: clearSession,
    }),
    [accessToken, user, loading, signIn, signUp, signOut, clearSession]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside SessionProvider');
  return ctx;
}
