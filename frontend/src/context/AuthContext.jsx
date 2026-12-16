import React, { createContext, useContext, useEffect, useState } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

function getStoredToken() {
  return (
    localStorage.getItem('bionova_token') ||
    sessionStorage.getItem('bionova_token')
  );
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const raw =
      localStorage.getItem('bionova_user') ||
      sessionStorage.getItem('bionova_user');
    try {
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [initializing, setInitializing] = useState(() => Boolean(getStoredToken()));

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setInitializing(false);
      return;
    }

    let cancelled = false;
    api
      .get('/auth/profile')
      .then((res) => {
        if (!cancelled && res.data?.user) {
          setUser(res.data.user);
          const storage = localStorage.getItem('bionova_token')
            ? localStorage
            : sessionStorage;
          storage.setItem('bionova_user', JSON.stringify(res.data.user));
        }
      })
      .catch((err) => {
        if (!cancelled && err.response?.status === 401) {
          localStorage.removeItem('bionova_token');
          localStorage.removeItem('bionova_user');
          sessionStorage.removeItem('bionova_token');
          sessionStorage.removeItem('bionova_user');
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setInitializing(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const login = (token, userData, rememberMe = true) => {
    const storage = rememberMe ? localStorage : sessionStorage;
    storage.setItem('bionova_token', token);
    storage.setItem('bionova_user', JSON.stringify(userData));
    setUser(userData);
  };

  const updateUser = (userData) => {
    const storage = localStorage.getItem('bionova_token')
      ? localStorage
      : sessionStorage;
    storage.setItem('bionova_user', JSON.stringify(userData));
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('bionova_token');
    localStorage.removeItem('bionova_user');
    sessionStorage.removeItem('bionova_token');
    sessionStorage.removeItem('bionova_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, setUser, updateUser, login, logout, initializing }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
