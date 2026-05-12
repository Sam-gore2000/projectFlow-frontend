import React, { createContext, useContext, useState, useCallback } from 'react';
import api from '../utils/api.jsx';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem('pf_user')); } catch { return null; } });
  const [token, setToken] = useState(() => localStorage.getItem('pf_token'));

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('pf_token', data.token);
    localStorage.setItem('pf_user', JSON.stringify(data.user));
    setToken(data.token); setUser(data.user);
    return data;
  }, []);

  const register = useCallback(async (formData) => {
    // formData can be FormData object (with avatar) or plain object
    const isFormData = formData instanceof FormData;
    const { data } = await api.post('/auth/register', formData, 
      isFormData ? { headers: { 'Content-Type': 'multipart/form-data' } } : {}
    );
    localStorage.setItem('pf_token', data.token);
    localStorage.setItem('pf_user', JSON.stringify(data.user));
    setToken(data.token); setUser(data.user);
    return data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('pf_token'); localStorage.removeItem('pf_user');
    setToken(null); setUser(null);
  }, []);

  const isAdmin   = user?.role === 'Admin';
  const isManager = user?.role === 'Manager' || isAdmin;
  // ALL roles can create projects and tasks
  const canCreate = !!user;

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, isAdmin, isManager, canCreate, isAuthenticated: !!token }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
