import { useEffect } from 'react';
import { Link, useRouteError } from 'react-router';
import { usePageTitle } from '../usePageTitle';
import styles from './AuthLayout.module.css';

const RouteErrorPage = () => {
  const error = useRouteError();
  usePageTitle('Something went wrong');

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className={styles.page}>
      <span className={styles.brand}>g22 movies</span>
      <div className="sticky-note" role="alert">
        <h1> Something went wrong. This page hit an unexpected error.</h1>
        <button type="button" onClick={() => window.location.reload()}>
          Reload
        </button>
        <Link to="/">Go to recommendations</Link>
      </div>
    </main>
  );
};

export default RouteErrorPage;
