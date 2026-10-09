import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth/useAuth';

const AppLayout = () => {
  const { user, logout } = useAuth();

  return (
    <div>
      <header>
        <nav>
          <NavLink to="/" end>
            Recommendations
          </NavLink>
          <NavLink to="/profile">Profile</NavLink>
        </nav>
        <div>
          <span>{user?.email}</span>
          <button type="button" onClick={logout}>
            Log out
          </button>
        </div>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
};

export default AppLayout;
