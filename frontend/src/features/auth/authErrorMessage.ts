import { ApiError, NetworkError } from '../../api/errors';

export function authErrorMessage(err: unknown): string {
  if (err instanceof NetworkError) {
    return "Can't reach the server. Check your connection and try again.";
  }
  if (err instanceof ApiError && err.status >= 500) {
    return 'The server is having trouble. Try again in a moment.';
  }
  return 'Something went wrong. Try again.';
}
