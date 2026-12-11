import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ErrorBanner, Spinner } from './Feedback';

// Wraps every page that needs a logged-in user. Guests are sent to /login,
// and come back to the page they wanted after logging in.
export default function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'checking') return <Spinner label="Checking your session…" />;
  if (status === 'offline') {
    return (
      <div className="page">
        <ErrorBanner
          message="Cannot reach the server. Check your connection and try again."
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }
  if (status === 'guest') return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return <Outlet />;
}
