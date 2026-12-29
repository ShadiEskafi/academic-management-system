import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { LayoutDashboard, GraduationCap } from 'lucide-react';
import { fetchDashboardData } from '../api/dashboard.js';
import { setCurrentSemester } from '../api/semesters.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { queryKeys } from '../lib/queryClient.js';
import { PageSkeleton } from '../components/ui/Skeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { EmptySemesterWidget } from '../features/dashboard/EmptySemesterWidget.jsx';
import { ActiveSessionWidget } from '../features/dashboard/ActiveSessionWidget.jsx';
import { StatsSummaryWidget } from '../features/dashboard/StatsSummaryWidget.jsx';
import { CourseProgressWidget } from '../features/dashboard/CourseProgressWidget.jsx';
import { UpcomingDeadlinesWidget } from '../features/dashboard/UpcomingDeadlinesWidget.jsx';
import { WeeklyActivityWidget } from '../features/dashboard/WeeklyActivityWidget.jsx';

export default function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [deadlineFilter, setDeadlineFilter] = useState('all');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.dashboard(user?.id),
    queryFn: async () => {
      const res = await fetchDashboardData(user?.id);
      if (res.error) throw res.error;
      return res;
    },
    enabled: Boolean(user?.id),
  });

  const switchSemesterMutation = useMutation({
    mutationFn: (semesterId) => setCurrentSemester(semesterId),
    onSuccess: (res) => {
      if (res?.error) {
        showToast('تعذر تغيير الفصل الحالي', 'error');
        return;
      }
      showToast('تم تغيير الفصل الحالي بنجاح', 'success');
      qc.invalidateQueries({ queryKey: queryKeys.dashboard(user?.id) });
      qc.invalidateQueries({ queryKey: queryKeys.semesters(user?.id) });
      qc.invalidateQueries({ queryKey: ['planner', user?.id] });
    },
  });

  if (isLoading) return <PageSkeleton cards={4} />;
  if (error) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <ErrorState title="تعذر تحميل بيانات لوحة التحكم" message={error.message} onRetry={refetch} />
      </div>
    );
  }

  const {
    hasActiveSemester,
    currentSemester,
    allSemesters = [],
    courses = [],
    upcomingDeadlines = [],
    weeklyStats = {},
    overallStats = {},
  } = data || {};

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-fg">
            <LayoutDashboard size={26} className="text-amber" />
            <span>لوحة التحكم المركزية</span>
          </h1>
          <p className="mt-1 text-sm text-fg-secondary">
            نظرة عامة هادئة على أدائك الأكاديمي، جدول المذاكرة، والاستحقاقات القادمة.
          </p>
        </div>

        {hasActiveSemester && allSemesters.length > 0 && (
          <div className="inline-flex items-center gap-2.5 rounded-2xl border border-line-amber bg-amber-soft px-3.5 py-2">
            <GraduationCap size={18} className="text-amber shrink-0" />
            <label htmlFor="dash-semester" className="text-xs font-semibold text-amber whitespace-nowrap">
              الفصل الحالي:
            </label>
            <select
              id="dash-semester"
              value={currentSemester?.id || ''}
              disabled={switchSemesterMutation.isPending}
              onChange={(e) => {
                const nextId = e.target.value;
                if (nextId && nextId !== currentSemester?.id) {
                  switchSemesterMutation.mutate(nextId);
                }
              }}
              className="rounded-lg border border-line bg-surface px-2.5 py-1 text-xs font-bold text-fg focus:border-amber focus:outline-none cursor-pointer"
            >
              {allSemesters.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </header>

      {!hasActiveSemester ? (
        <EmptySemesterWidget onGoSemesters={() => navigate('/semesters')} />
      ) : (
        <>
          <ActiveSessionWidget courses={courses} />
          <StatsSummaryWidget stats={overallStats} />
          <CourseProgressWidget courses={courses} semesterId={currentSemester?.id} />
          <div className="grid gap-6 lg:grid-cols-2">
            <UpcomingDeadlinesWidget
              deadlines={upcomingDeadlines}
              filter={deadlineFilter}
              onFilterChange={setDeadlineFilter}
            />
            <WeeklyActivityWidget weeklyStats={weeklyStats} />
          </div>
        </>
      )}
    </div>
  );
}
