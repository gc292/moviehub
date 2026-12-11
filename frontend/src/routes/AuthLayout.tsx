import { Outlet } from 'react-router';
import styles from './AuthLayout.module.css';

const AuthLayout = () => {
  return (
    <main className={styles.page}>
      <span className={styles.brand}>MovieHub</span>
      <div className={`sketch-box ${styles.card}`}>
        <Outlet />
      </div>
    </main>
  );
};

export default AuthLayout;
