import { Link } from 'react-router';
import type { PublicProfile } from '../../api/types';
import styles from './People.module.css';

type Props = {
  profile: PublicProfile;
  headingLevel: 'h1' | 'h2';
  linkToDetail?: boolean;
};

const ProfileCard = ({ profile, headingLevel: Heading, linkToDetail = false }: Props) => {
  const name = profile.display_name?.trim() || 'Unnamed user';
  const interests = profile.interests ?? [];

  return (
    <article className={`sketch-box ${styles.card}`}>
      <Heading className={styles.name}>
        {linkToDetail ? (
          <Link to={`/people/${profile.id}`} className={styles.nameLink}>
            {name}
          </Link>
        ) : (
          name
        )}
      </Heading>

      {interests.length > 0 ? (
        <ul className={styles.chips} aria-label="Interests">
          {interests.map((interest) => (
            <li key={interest} className={styles.chip}>
              {interest}
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.muted}>No interests yet</p>
      )}

      {profile.bio ? <p>{profile.bio}</p> : <p className={styles.muted}>No bio yet</p>}
    </article>
  );
};

export default ProfileCard;
