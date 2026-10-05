import { NavLink, Outlet } from 'react-router';

const AppLayout = () => {
  return (
    <div>
      <header>
        <nav>
          <NavLink to="/" end>
            Recommendations
          </NavLink>
          <NavLink to="/profile">Profile</NavLink>
        </nav>
      </header>
      <main>
        <Outlet />
      </main>
    </div>
  );
};

export default AppLayout;
