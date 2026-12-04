import { createContext, useContext, useState, useCallback } from 'react';
import { api } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

const read = () => {
  try {
    return JSON.parse(localStorage.getItem('library_auth')) || { token: null, user: null };
  } catch {
    return { token: null, user: null };
  }
};

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(read);

  const save = (data) => {
    localStorage.setItem('library_auth', JSON.stringify(data));
    setAuth(data);
  };

  const login = useCallback(async (email, password) => {
    const data = await api('/auth/login', { method: 'POST', body: { email, password } });
    save({ token: data.token, user: data.user });
  }, []);

  const register = useCallback(async (name, email, password) => {
    const data = await api('/auth/register', { method: 'POST', body: { name, email, password } });
    save({ token: data.token, user: data.user });
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('library_auth');
    setAuth({ token: null, user: null });
  }, []);

  return (
    <AuthContext.Provider value={{ ...auth, login, register, logout, isAdmin: auth.user?.role === 'admin' }}>
      {children}
    </AuthContext.Provider>
  );
}
