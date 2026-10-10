import { zodResolver } from '@hookform/resolvers/zod';
import { usePageTitle } from '../../usePageTitle';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import type { Credentials } from '../../api/types';
import type { CredentialsSchema } from './credentialsSchemas';
import styles from './CredentialsForm.module.css';

export type CredentialsFormErrors = { form?: string; email?: string };

type Props = {
  title: string;
  submitLabel: string;
  submittingLabel: string;
  schema: CredentialsSchema;
  passwordAutoComplete: 'current-password' | 'new-password';
  passwordHint?: string;
  defaultEmail?: string;
  notice?: string;
  onSubmit: (values: Credentials) => Promise<CredentialsFormErrors | void>;
  footer: ReactNode;
};

const CredentialsForm = ({
  title,
  submitLabel,
  submittingLabel,
  schema,
  passwordAutoComplete,
  passwordHint,
  defaultEmail,
  notice,
  onSubmit,
  footer,
}: Props) => {
  usePageTitle(title);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<Credentials>({
    resolver: zodResolver(schema),
    defaultValues: { email: defaultEmail ?? '', password: '' },
  });

  const [formError, setFormError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const submit = async (values: Credentials) => {
    setFormError(null);
    const result = await onSubmit(values);
    if (!result) return;
    if (result.email) setError('email', { message: result.email });
    if (result.form) setFormError(result.form);
  };

  const passwordDescribedBy =
    [passwordHint && 'password-hint', errors.password && 'password-error']
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <form className={styles.form} onSubmit={handleSubmit(submit)} noValidate>
      <h1>{title}</h1>

      {notice && (
        <p role="status" className={styles.notice}>
          {notice}
        </p>
      )}

      <div className={styles.field}>
        <label htmlFor="email">Email</label>
        <input
          id="email"
          className={styles.input}
          type="email"
          autoComplete="email"
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? 'email-error' : undefined}
          {...register('email')}
        />
        {errors.email && (
          <p id="email-error" className={styles.error}>
            {errors.email.message}
          </p>
        )}
      </div>

      <div className={styles.field}>
        <label htmlFor="password">Password</label>
        <div className={styles.inputRow}>
          <input
            id="password"
            className={styles.input}
            type={showPassword ? 'text' : 'password'}
            autoComplete={passwordAutoComplete}
            aria-invalid={!!errors.password}
            aria-describedby={passwordDescribedBy}
            {...register('password')}
          />
          <button
            type="button"
            className={`text-button ${styles.toggle}`}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            onClick={() => setShowPassword((s) => !s)}
          >
            {showPassword ? 'Hide' : 'Show'}
          </button>
        </div>
        {passwordHint && (
          <p id="password-hint" className={styles.hint}>
            {passwordHint}
          </p>
        )}
        {errors.password && (
          <p id="password-error" className={styles.error}>
            {errors.password.message}
          </p>
        )}
      </div>

      <button type="submit" className={styles.submit} disabled={isSubmitting}>
        {isSubmitting ? submittingLabel : submitLabel}
      </button>

      {formError && (
        <p role="alert" className={styles.alert}>
          {formError}
        </p>
      )}

      <div className={styles.footer}>{footer}</div>
    </form>
  );
};

export default CredentialsForm;
