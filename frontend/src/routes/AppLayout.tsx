import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth/useAuth';
import styles from './AppLayout.module.css';

const tabClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? `${styles.tab} ${styles.tabActive}` : styles.tab;

const AppLayout = () => {
  const { user, logout } = useAuth();

  return (
    <div className={styles.shell}>
      <div className={styles.brandRow}>
        <span className={styles.brand}>g22 movies</span>
        <span className={styles.email}>{user?.email}</span>
      </div>

      <div className={`sketch-box ${styles.frame}`}>
        <header>
          <nav className={styles.tabs}>
            <NavLink to="/profile" className={tabClass}>
              Profile
            </NavLink>
            <NavLink to="/" end className={tabClass}>
              Recommendations
            </NavLink>
            <NavLink to="/people" className={tabClass}>
              People
            </NavLink>
            <button type="button" className={styles.logout} onClick={logout}>
              Log out
            </button>
          </nav>
        </header>
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
