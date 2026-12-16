import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ children }) {
  const { user, initializing } = useAuth();
  const location = useLocation();
  const hasToken =
    localStorage.getItem('bionova_token') ||
    sessionStorage.getItem('bionova_token');

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F9FD]">
        <div className="flex items-center gap-3 text-[#102A43] font-medium">
          <Loader2 className="w-5 h-5 animate-spin text-[#159A9C]" />
          <span>Loading researcher workspace...</span>
        </div>
      </div>
    );
  }

  if (!user || !hasToken) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
