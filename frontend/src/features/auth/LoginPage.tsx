import { Link, useLocation, useNavigate } from 'react-router';
import { ApiError } from '../../api/errors';
import type { Credentials } from '../../api/types';
import { useAuth } from '../../auth/useAuth';
import { authErrorMessage } from './authErrorMessage';
import CredentialsForm, { type CredentialsFormErrors } from './CredentialsForm';
import { loginSchema } from './credentialsSchemas';

type LoginLocationState = { email?: string; justRegistered?: boolean } | null;

const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const state = useLocation().state as LoginLocationState;

  const handleLogin = async (values: Credentials): Promise<CredentialsFormErrors | void> => {
    try {
      await login(values);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return { form: 'Invalid email or password' };
      }
      return { form: authErrorMessage(err) };
    }
  };

  return (
    <CredentialsForm
      title="Log in"
      submitLabel="Log in"
      submittingLabel="Logging in…"
      schema={loginSchema}
      passwordAutoComplete="current-password"
      defaultEmail={state?.email}
      notice={state?.justRegistered ? 'Account created. Please log in.' : undefined}
      onSubmit={handleLogin}
      footer={
        <p>
          Don't have an account? <Link to="/register">Register</Link>
        </p>
      }
    />
  );
};

export default LoginPage;
