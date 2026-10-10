import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../auth/useAuth';

const RedirectIfAuthed = () => {
  const { isAuthenticated } = useAuth();

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
};

export default RedirectIfAuthed;
