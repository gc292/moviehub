import { Link } from 'react-router';
import type { CachedRecommendation, Recommendation } from '../../api/types';
import styles from './RecommendationsPage.module.css';

type Row = Recommendation & Partial<Pick<CachedRecommendation, 'generated_at'>>;
type GenerateMoreProps = {
  onGenerate: () => void;
  isGenerating: boolean;
  failed: boolean;
};
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

// State A
export const EmptyInterests = () => (
  <div className={styles.box}>
    <p>Either your bio is empty or you didn't disclose your interests. Please tell us about it.</p>
    <Link to="/profile" className={styles.cta}>
      Add Bio/Interests
    </Link>
  </div>
);

export const GeneratingMessage = ({ seconds }: { seconds: number }) => {
  const message =
    seconds < 8
      ? 'Finding movies for you…'
      : seconds < 20
        ? 'The AI is thinking — this can take up to 30 seconds…'
        : 'Almost there…';

  return (
    <div className={styles.box} role="status">
      <p>{message}</p>
    </div>
  );
};

export const LoadError = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div className={styles.box} role="alert">
    <p className={styles.alert}>{message}</p>
    <button type="button" onClick={onRetry}>
      Try again
    </button>
  </div>
);

// State B
export const RecommendationsTable = ({ items }: { items: Row[] }) => (
  <div className={styles.tableWrap}>
    <table className={styles.table}>
      <caption className="visually-hidden">Recommendations, most recent first</caption>
      <thead>
        <tr>
          <th scope="col" className={styles.index}>
            #
          </th>
          <th scope="col">Title</th>
          <th scope="col">Why you might like it</th>
          <th scope="col" className={styles.date}>
            Generated
          </th>
        </tr>
      </thead>
      <tbody>
        {items.map((item, i) => (
          <tr key={item.title}>
            <td className={styles.index}>{i + 1}</td>
            <td className={styles.title}>{item.title}</td>
            <td>{item.reason}</td>
            <td className={styles.date}>
              {item.generated_at ? dateFormat.format(new Date(item.generated_at)) : '—'}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

// State B
export const GenerateMore = ({ onGenerate, isGenerating, failed }: GenerateMoreProps) => (
  <div className={styles.generate}>
    <p className={styles.muted}>Would like to generate fresh batch? Click below.</p>
    <button
      type="button"
      className={styles.generateButton}
      onClick={onGenerate}
      disabled={isGenerating}
    >
      {isGenerating ? 'Generating…' : 'Generate!'}
    </button>
    {failed && (
      <p role="alert" className={styles.alert}>
        Couldn't get new movies. Try again.
      </p>
    )}
  </div>
);
