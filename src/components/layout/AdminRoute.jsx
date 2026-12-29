import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { PageSkeleton } from '../ui/Skeleton.jsx';
import ForbiddenPage from '../../pages/ForbiddenPage.jsx';

export function AdminRoute({ children }) {
  const { user, isAdmin, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center p-6">
        <div className="w-full max-w-4xl">
          <PageSkeleton cards={4} />
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!isAdmin) {
    return <ForbiddenPage />;
  }

  return children;
}
