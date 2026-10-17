import { useState } from 'react';
import { Link } from 'react-router';
import type { CachedRecommendation, Recommendation } from '../../api/types';
import styles from './RecommendationsPage.module.css';

type Row = Recommendation & Partial<Pick<CachedRecommendation, 'generated_at'>>;
type GenerateMoreProps = {
  onGenerate: (query?: string) => void;
  isGenerating: boolean;
  failed: boolean;
};
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' });

// state A - empty state
export const EmptyInterests = () => (
  <div className="sticky-note">
    <p>Either your bio is empty or you didn't disclose your interests. Please tell us about it.</p>
    <Link to="/profile" className={styles.cta}>
      Add Bio/Interests
    </Link>
  </div>
);

// state C - AI loading
export const GeneratingMessage = ({ seconds }: { seconds: number }) => {
  const message =
    seconds < 8
      ? 'Finding movies for you…'
      : seconds < 20
        ? 'The AI is thinking — this can take up to 30 seconds…'
        : 'Almost there…';

  return (
    <div className="sticky-note" role="status">
      <p>{message}</p>
    </div>
  );
};

// state B - recommendations table
export const RecommendationsTable = ({ items }: { items: Row[] }) => (
  <div className={`sketch-box ${styles.tableWrap}`}>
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

// state B - generate more recommendations
export const GenerateMore = ({ onGenerate, isGenerating, failed }: GenerateMoreProps) => {
  const [query, setQuery] = useState('');
  return (
    <form
      className={styles.generate}
      onSubmit={(e) => {
        e.preventDefault();
        onGenerate(query.trim() || undefined);
      }}
    >
      <label className={styles.muted} htmlFor="movie-query">
        Want something different? Tell us what you're in the mood for (or leave empty for a fresh
        batch).
      </label>
      <input
        id="movie-query"
        type="text"
        value={query}
        maxLength={300}
        placeholder="e.g. a lighter comedy, a 90s thriller"
        onChange={(e) => setQuery(e.target.value)}
        disabled={isGenerating}
      />
      <button type="submit" disabled={isGenerating}>
        {isGenerating ? 'Generating…' : 'Generate!'}
      </button>
      {failed && (
        <p role="alert" className={styles.alert}>
          Couldn't get new movies. Try again.
        </p>
      )}
    </form>
  );
};

// state D - load Error (extracted into shared component) - frontend/src/componenents/LoadError.tsx
