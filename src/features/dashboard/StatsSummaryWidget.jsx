import { Clock, TrendingUp, BookOpen, Calendar } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';

export function StatsSummaryWidget({ stats = {} }) {
  const {
    totalStudyHours = '0.0',
    overallTopicsProgress = 0,
    activeCoursesCount = 0,
    pendingDeadlinesCount = 0,
  } = stats;

  const progress = Number.isFinite(Number(overallTopicsProgress))
    ? Math.min(100, Math.max(0, Math.round(Number(overallTopicsProgress))))
    : 0;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card className="flex items-center gap-4 p-5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-soft text-amber">
          <Clock size={22} />
        </div>
        <div>
          <span className="text-xs font-medium text-fg-secondary">ساعات المذاكرة المنجزة</span>
          <div className="mt-0.5 text-2xl font-extrabold text-fg tabular-nums">
            {totalStudyHours}{' '}
            <span className="text-xs font-normal text-fg-tertiary">ساعة</span>
          </div>
        </div>
      </Card>

      <Card className="flex items-center gap-4 p-5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-soft text-emerald">
          <TrendingUp size={22} />
        </div>
        <div className="flex-1 min-w-0">
          <span className="text-xs font-medium text-fg-secondary">التقدم الأكاديمي العام</span>
          <div className="mt-0.5 text-2xl font-extrabold text-fg tabular-nums">{progress}%</div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-elevated">
            <div
              className="h-full rounded-full bg-emerald transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </Card>

      <Card className="flex items-center gap-4 p-5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-info-soft text-info">
          <BookOpen size={22} />
        </div>
        <div>
          <span className="text-xs font-medium text-fg-secondary">المقررات النشطة</span>
          <div className="mt-0.5 text-2xl font-extrabold text-fg tabular-nums">
            {activeCoursesCount}{' '}
            <span className="text-xs font-normal text-fg-tertiary">مادة</span>
          </div>
        </div>
      </Card>

      <Card className="flex items-center gap-4 p-5">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-coral-soft text-coral">
          <Calendar size={22} />
        </div>
        <div>
          <span className="text-xs font-medium text-fg-secondary">الاستحقاقات القادمة</span>
          <div className="mt-0.5 text-2xl font-extrabold text-fg tabular-nums">
            {pendingDeadlinesCount}{' '}
            <span className="text-xs font-normal text-fg-tertiary">مهمة/اختبار</span>
          </div>
        </div>
      </Card>
    </div>
  );
}
