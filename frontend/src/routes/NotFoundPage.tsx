import { Link } from 'react-router';
import styles from './AuthLayout.module.css';

const NotFoundPage = () => {
  return (
    <main className={styles.page}>
      <div className={styles.card}>
        <h1>Page not found</h1>
        <Link to="/">Go back to recommendations</Link>
      </div>
    </main>
  );
};

export default NotFoundPage;
