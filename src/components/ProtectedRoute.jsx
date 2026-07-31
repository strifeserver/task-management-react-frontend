import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getUserPermissions } from '../config/navigation';

// Determine the default home path for a given role
const getRoleHome = (role) => {
  if (role === 'admin') return '/dashboard';
  if (role === 'manager') return '/analytics';
  return '/tasks';
};

export const ProtectedRoute = ({ children, allowedRoles, permissionModule }) => {
  const { user, token, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="text-primary font-bold">Loading...</div>
      </div>
    );
  }

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={getRoleHome(user.role)} replace />;
  }

  if (permissionModule) {
    const permissions = getUserPermissions(user);
    // If user has an access_level assigned, enforce it strictly
    if (permissions !== null) {
      const modulePerms = permissions?.[permissionModule];
      // Deny if module key is missing OR access is not explicitly true
      if (!modulePerms || modulePerms.access !== true) {
        return <Navigate to={getRoleHome(user.role)} replace />;
      }
    }
    // If user has no access_level at all (permissions === null), allow through
    // (access_level not yet assigned — handled by admin)
  }

  return children;
};
