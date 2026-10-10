import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../auth/useAuth';

const RequireAuth = () => {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
};

export default RequireAuth;
