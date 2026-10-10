import { createBrowserRouter } from 'react-router';
import RecommendationsPage from '../features/recommendations/RecommendationsPage';
import ProfilePage from '../features/profile/ProfilePage';
import AppLayout from './AppLayout';
import AuthLayout from './AuthLayout';
import LoginPage from '../features/auth/LoginPage';
import RegisterPage from '../features/auth/RegisterPage';
import NotFoundPage from './NotFoundPage';
import RequireAuth from './RequireAuth';
import RedirectIfAuthed from './RedirectIfAuthed';
import PeoplePage from '../features/people/PeoplePage';
import PersonPage from '../features/people/PersonPage';
import RouteErrorPage from './RouteErrorPage';

const router = createBrowserRouter([
  {
    ErrorBoundary: RouteErrorPage,
    children: [
      {
        Component: RedirectIfAuthed,
        children: [
          {
            Component: AuthLayout,
            children: [
              {
                path: '/register',
                Component: RegisterPage,
              },
              {
                path: '/login',
                Component: LoginPage,
              },
            ],
          },
        ],
      },
      {
        Component: RequireAuth,
        children: [
          {
            Component: AppLayout,
            children: [
              {
                path: '/',
                Component: RecommendationsPage,
              },
              {
                path: '/profile',
                Component: ProfilePage,
              },
              {
                path: '/people',
                Component: PeoplePage,
              },
              {
                path: '/people/:id',
                Component: PersonPage,
              },
            ],
          },
        ],
      },
      {
        path: '*',
        Component: NotFoundPage,
      },
    ],
  },
]);

export default router;
