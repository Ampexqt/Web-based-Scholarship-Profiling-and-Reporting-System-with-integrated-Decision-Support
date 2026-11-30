import { Navigate, Outlet } from 'react-router-dom';

interface ProtectedRouteProps {
  allowedRoles?: string[];
}

export const ProtectedRoute = ({ allowedRoles }: ProtectedRouteProps) => {
  // For now, we check localStorage flags backed by HttpOnly cookie auth on API requests.
  const isAuthenticated = localStorage.getItem('isLoggedIn') === 'true';
  const userRole = localStorage.getItem('userRole')?.toLowerCase() ?? '';

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && !allowedRoles.map((role) => role.toLowerCase()).includes(userRole)) {
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userName');
    localStorage.removeItem('user');

    return (
      <Navigate
        to="/login"
        replace
        state={userRole === 'staff' ? { staffAccessBlocked: true } : undefined}
      />
    );
  }

  return <Outlet />;
};
