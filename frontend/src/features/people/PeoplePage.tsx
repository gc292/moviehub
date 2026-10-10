import ProfileCard from './ProfileCard';
import { usePageTitle } from '../../usePageTitle';
import styles from './People.module.css';
import { usePeople } from './usePeople';

const PeoplePage = () => {
  usePageTitle('People');
  const peopleQuery = usePeople();

  const renderContent = () => {
    if (peopleQuery.isPending) return <p className={styles.muted}>Loading people…</p>;

    if (peopleQuery.isError) {
      return (
        <div className="sticky-note" role="alert">
          <p className={styles.alert}>Couldn't load people.</p>
          <button type="button" onClick={() => peopleQuery.refetch()}>
            Try again
          </button>
        </div>
      );
    }

    if (peopleQuery.data.length === 0) {
      return <p className={styles.muted}>No one else has joined yet.</p>;
    }

    return (
      <ul className={styles.list}>
        {peopleQuery.data.map((person) => (
          <li key={person.id}>
            <ProfileCard profile={person} headingLevel="h2" linkToDetail />
          </li>
        ))}
      </ul>
    );
  };

  return (
    <>
      <h1>People</h1>
      {renderContent()}
    </>
  );
};

export default PeoplePage;
