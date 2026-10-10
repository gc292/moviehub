import { NavLink, Outlet } from 'react-router';
import { useAuth } from '../auth/useAuth';
import styles from './AppLayout.module.css';

const tabClass = ({ isActive }: { isActive: boolean }) =>
  isActive ? `${styles.tab} ${styles.tabActive}` : styles.tab;

const AppLayout = () => {
  const { user, logout } = useAuth();

  return (
    <div className={styles.shell}>
      <div className={styles.frame}>
        <header className={styles.topbar}>
          <nav className={styles.nav}>
            <NavLink to="/profile" className={tabClass}>
              Profile
            </NavLink>
            <NavLink to="/" end className={tabClass}>
              Recommendations
            </NavLink>
            <NavLink to="/people" className={tabClass}>
              People
            </NavLink>
          </nav>
          <div className={styles.account}>
            <span className={styles.email}>{user?.email}</span>
            <button type="button" className={styles.logout} onClick={logout}>
              Log out
            </button>
          </div>
        </header>
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default AppLayout;
