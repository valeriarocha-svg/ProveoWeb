import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

const readStoredUser = () => {
  try {
    return JSON.parse(localStorage.getItem('user') || 'null');
  } catch {
    localStorage.removeItem('user');
    return null;
  }
};

// Ruta inicial de cada rol después de iniciar sesión (HU 01).
export const homeForRole = (rol) => ({
  proveedor: '/panel',
  cliente: '/panel',
  administrador: '/admin',
}[rol] || '/');

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(() => (localStorage.getItem('token') ? readStoredUser() : null));

  const login = useCallback((newToken, newUser) => {
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(newUser));
    setToken(newToken);
    setUser(newUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  }, []);

  const updateUser = useCallback((changes) => {
    setUser((current) => {
      const next = { ...current, ...changes };
      localStorage.setItem('user', JSON.stringify(next));
      return next;
    });
  }, []);

  // Valida la sesión guardada al abrir la aplicación.
  useEffect(() => {
    if (!token) return;
    api.get('/auth/me')
      .then(({ data }) => updateUser(data.user))
      .catch(() => {});
  }, [token, updateUser]);

  useEffect(() => {
    window.addEventListener('proveo:sesion-expirada', logout);
    return () => window.removeEventListener('proveo:sesion-expirada', logout);
  }, [logout]);

  const value = useMemo(() => ({ token, user, login, logout, updateUser }), [token, user, login, logout, updateUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
