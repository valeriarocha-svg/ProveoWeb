import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { homeForRole, useAuth } from '../context/AuthContext';

// Redirige al inicio de sesión si no hay sesión, o al panel propio si el rol no corresponde.
const ProtectedRoute = ({ roles, children }) => {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.rol)) return <Navigate to={homeForRole(user.rol)} replace />;
  return children;
};

export default ProtectedRoute;
