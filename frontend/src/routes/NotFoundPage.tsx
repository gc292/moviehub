import { Link } from 'react-router';
import { usePageTitle } from '../usePageTitle';
import styles from './AuthLayout.module.css';

const NotFoundPage = () => {
  usePageTitle('Page not found');
  return (
    <main className={styles.page}>
      <span className={styles.brand}>g22 movies</span>
      <div className="sticky-note">
        <h1>Page not found</h1>
        <Link to="/">Go back to recommendations</Link>
      </div>
    </main>
  );
};

export default NotFoundPage;
