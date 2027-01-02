import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { LegacyHashRedirect } from './components/layout/LegacyHashRedirect.jsx';
import { ProtectedRoute } from './components/layout/ProtectedRoute.jsx';
import { AdminRoute } from './components/layout/AdminRoute.jsx';
import { PageSkeleton } from './components/ui/Skeleton.jsx';

const AppShell = lazy(() => import('./components/layout/AppShell.jsx'));
const LandingPage = lazy(() => import('./pages/LandingPage.jsx'));
const LoginPage = lazy(() => import('./pages/LoginPage.jsx'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage.jsx'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage.jsx'));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage.jsx'));
const DashboardPage = lazy(() => import('./pages/DashboardPage.jsx'));
const WeeklyPlannerPage = lazy(() => import('./pages/WeeklyPlannerPage.jsx'));
const SemestersPage = lazy(() => import('./pages/SemestersPage.jsx'));
const CoursesPage = lazy(() => import('./pages/CoursesPage.jsx'));
const CourseDetailPage = lazy(() => import('./pages/CourseDetailPage.jsx'));
const AvailabilityPage = lazy(() => import('./pages/AvailabilityPage.jsx'));
const GpaSimulatorPage = lazy(() => import('./pages/GpaSimulatorPage.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));

function RouteFallback() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="w-full max-w-5xl">
        <PageSkeleton cards={3} />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <LegacyHashRedirect />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Public & Auth routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Standalone Onboarding */}
          <Route
            path="/onboarding"
            element={
              <ProtectedRoute allowUnboarded>
                <OnboardingPage />
              </ProtectedRoute>
            }
          />

          {/* Standalone Admin Cockpit */}
          <Route
            path="/admin"
            element={
              <AdminRoute>
                <AdminPage />
              </AdminRoute>
            }
          />

          {/* Protected Student App Shell */}
          <Route
            element={
              <ProtectedRoute>
                <AppShell />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/planner" element={<WeeklyPlannerPage />} />
            <Route path="/availability" element={<AvailabilityPage />} />
            <Route path="/timetable" element={<Navigate to="/availability?tab=classes" replace />} />
            <Route path="/gpa" element={<GpaSimulatorPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/semesters" element={<SemestersPage />} />
            <Route path="/semesters/:semesterId/courses" element={<CoursesPage />} />
            <Route path="/semesters/:semesterId/courses/:courseId" element={<CourseDetailPage />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
