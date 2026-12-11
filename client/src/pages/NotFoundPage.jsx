import { Link } from 'react-router-dom';
import { EmptyState } from '../components/Feedback';

export default function NotFoundPage() {
  return (
    <EmptyState title="Page not found.">
      <Link to="/" className="btn">Go to incidents</Link>
    </EmptyState>
  );
}
