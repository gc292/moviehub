import styles from './LoadError.module.css';

type Props = {
  message: string;
  onRetry: () => void;
};

const LoadError = ({ message, onRetry }: Props) => (
  <div className="sticky-note" role="alert">
    <p className={styles.message}>{message}</p>
    <button type="button" onClick={onRetry}>
      Try again
    </button>
  </div>
);

export default LoadError;
