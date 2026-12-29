import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { PageSkeleton } from '../ui/Skeleton.jsx';

export function ProtectedRoute({ children, allowUnboarded = false }) {
  const { user, isOnboarded, isAdmin, isLoading, isRecoveryMode } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="w-full max-w-4xl">
          <PageSkeleton cards={3} />
        </div>
      </div>
    );
  }

  if (isRecoveryMode) {
    return <Navigate to="/reset-password" replace />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!allowUnboarded && !isOnboarded && !isAdmin) {
    return <Navigate to="/onboarding" replace />;
  }

  if (allowUnboarded && isOnboarded) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}
