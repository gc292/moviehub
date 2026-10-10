import { Link, Navigate, useParams } from 'react-router';
import { usePageTitle } from '../../usePageTitle';
import { ApiError } from '../../api/errors';
import { useAuth } from '../../auth/useAuth';
import ProfileCard from './ProfileCard';
import styles from './People.module.css';
import { usePerson } from './usePerson';

const PersonPage = () => {
  const { user } = useAuth();
  const id = Number(useParams().id);
  const isValidId = Number.isInteger(id) && id > 0;
  const isMe = user?.id === id;

  const personQuery = usePerson(id, isValidId && !isMe);
  usePageTitle(personQuery.data?.display_name?.trim() || 'Person');

  if (isMe) return <Navigate to="/profile" replace />;

  const backLink = (
    <Link to="/people" className={styles.back}>
      ← All people
    </Link>
  );

  const notFound = (
    <>
      {backLink}
      <h1>User not found</h1>
      <p className={styles.muted}>This person doesn't exist or has left.</p>
    </>
  );

  if (!isValidId) return notFound;

  if (personQuery.isPending) {
    return (
      <>
        {backLink}
        <p className={styles.muted}>Loading…</p>
      </>
    );
  }

  if (personQuery.isError) {
    if (personQuery.error instanceof ApiError && personQuery.error.status === 404) return notFound;
    return (
      <>
        {backLink}
        <div className="sticky-note" role="alert">
          <p className={styles.alert}>Couldn't load this profile.</p>
          <button type="button" onClick={() => personQuery.refetch()}>
            Try again
          </button>
        </div>
      </>
    );
  }

  return (
    <>
      {backLink}
      <div className={styles.detail}>
        <ProfileCard profile={personQuery.data} headingLevel="h1" />
      </div>
    </>
  );
};

export default PersonPage;
