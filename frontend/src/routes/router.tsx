import { createBrowserRouter } from 'react-router';
import RecommendationsPage from '../features/recommendations/RecommendationsPage';
import ProfilePage from '../features/profile/ProfilePage';
import AppLayout from './AppLayout';
import AuthLayout from './AuthLayout';
import LoginPage from '../features/auth/LoginPage';
import RegisterPage from '../features/auth/RegisterPage';
import NotFoundPage from './NotFoundPage';

const router = createBrowserRouter([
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
    ],
  },
  {
    path: '*',
    Component: NotFoundPage,
  },
]);

export default router;
