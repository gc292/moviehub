import { Link, useNavigate } from 'react-router';
import { register as registerAccount } from '../../api/auth';
import { ApiError } from '../../api/errors';
import type { Credentials } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { authErrorMessage } from './authErrorMessage';
import CredentialsForm, { type CredentialsFormErrors } from './CredentialsForm';
import { registerSchema } from './credentialsSchemas';

const RegisterPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleRegister = async (values: Credentials): Promise<CredentialsFormErrors | void> => {
    try {
      await registerAccount(values);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        return { email: 'This email is already registered' };
      }
      return { form: authErrorMessage(err) };
    }

    try {
      await login(values);
      navigate('/', { replace: true });
    } catch {
      navigate('/login', { replace: true, state: { email: values.email, justRegistered: true } });
    }
  };

  return (
    <CredentialsForm
      title="Create account"
      submitLabel="Create account"
      submittingLabel="Creating account…"
      schema={registerSchema}
      passwordAutoComplete="new-password"
      passwordHint="At least 8 characters"
      onSubmit={handleRegister}
      footer={
        <p>
          Already Registered? <Link to="/login">Log in</Link>
        </p>
      }
    />
  );
};

export default RegisterPage;
