import { Outlet } from 'react-router';
import styles from './AuthLayout.module.css';

const AuthLayout = () => {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <Outlet />
      </div>
    </main>
  );
};

export default AuthLayout;
