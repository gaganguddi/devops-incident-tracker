import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi, setUnauthorizedHandler, tokenStore } from '../api/client';

const AuthContext = createContext(null);

/**
 * Holds who is logged in, for the whole app.
 * status: 'checking' (validating a saved token) | 'authenticated' | 'guest' | 'offline'
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(() => (tokenStore.get() ? 'checking' : 'guest'));

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setStatus('guest');
  }, []);

  // Any 401 from the API (expired or invalid token) logs the user out.
  useEffect(() => {
    setUnauthorizedHandler(logout);
  }, [logout]);

  // On first load, check that a saved token is still valid.
  useEffect(() => {
    if (!tokenStore.get()) return undefined;
    const controller = new AbortController();
    authApi
      .me(controller.signal)
      .then((result) => {
        setUser(result.data);
        setStatus('authenticated');
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        if (error.status === 401) logout();
        else setStatus('offline'); // server unreachable: keep the token and let the user retry
      });
    return () => controller.abort();
  }, [logout]);

  const completeLogin = useCallback(({ user: loggedInUser, token }) => {
    tokenStore.set(token);
    setUser(loggedInUser);
    setStatus('authenticated');
  }, []);

  const login = useCallback(
    async (email, password) => completeLogin((await authApi.login({ email, password })).data),
    [completeLogin]
  );

  const register = useCallback(
    async (name, email, password) => completeLogin((await authApi.register({ name, email, password })).data),
    [completeLogin]
  );

  const value = useMemo(() => ({ user, status, login, register, logout }), [user, status, login, register, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}
