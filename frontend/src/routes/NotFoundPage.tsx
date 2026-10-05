import { Link } from 'react-router';

const NotFoundPage = () => {
  return (
    <div>
      <h1>NotFoundPage</h1>
      <Link to="/">Go back to recommendations</Link>
    </div>
  );
};

export default NotFoundPage;
