import { Calendar, Award, FileText, CheckCircle2 } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { cn } from '../../utils/cn.js';

function getDaysRemaining(dateStr) {
  if (!dateStr) return null;
  const due = new Date(dateStr);
  if (isNaN(due.getTime())) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  due.setHours(0, 0, 0, 0);
  return Math.round((due.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

function formatArabicDays(days) {
  if (days < 0) return 'متأخر';
  if (days === 0) return 'اليوم';
  if (days === 1) return 'غداً';
  if (days === 2) return 'بعد يومين';
  if (days <= 10) return `بعد ${days} أيام`;
  return `بعد ${days} يوماً`;
}

export function UpcomingDeadlinesWidget({ deadlines = [], filter = 'all', onFilterChange }) {
  const filtered =
    filter === 'exams'
      ? deadlines.filter((d) => d.isExam)
      : filter === 'assignments'
      ? deadlines.filter((d) => !d.isExam)
      : deadlines;

  return (
    <Card className="flex h-full flex-col p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-fg">
          <Calendar size={18} className="text-coral" />
          <span>الاستحقاقات القادمة</span>
        </h2>

        <div className="flex items-center gap-1 rounded-xl border border-line bg-canvas p-1">
          {[
            { key: 'all', label: 'الكل' },
            { key: 'exams', label: 'الاختبارات' },
            { key: 'assignments', label: 'الواجبات' },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => onFilterChange(tab.key)}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer',
                filter === tab.key
                  ? 'bg-elevated text-amber font-semibold'
                  : 'text-fg-secondary hover:text-fg'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center text-fg-secondary">
          <CheckCircle2 size={30} className="mb-2 text-emerald opacity-80" />
          <p className="text-sm font-semibold text-fg">لا توجد استحقاقات قادمة حالياً</p>
          <span className="mt-1 text-xs text-fg-tertiary">كل أمورك مرتبة ولا توجد تسليمات متأخرة.</span>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.slice(0, 6).map((item) => {
            const days = getDaysRemaining(item.date);
            const variant =
              days !== null && days <= 0 ? 'coral' : days !== null && days <= 2 ? 'amber' : 'neutral';

            return (
              <div
                key={`${item.isExam ? 'exam' : 'assign'}-${item.id}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-line-subtle bg-elevated/50 px-3.5 py-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div
                    className={cn(
                      'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                      item.isExam ? 'bg-coral-soft text-coral' : 'bg-amber-soft text-amber'
                    )}
                  >
                    {item.isExam ? <Award size={17} /> : <FileText size={17} />}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-fg">{item.title}</div>
                    <div className="truncate text-xs text-fg-tertiary">
                      {item.courseTitle} &bull; {item.typeLabel}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  {days !== null && <Badge variant={variant}>{formatArabicDays(days)}</Badge>}
                  <span className="text-[11px] text-fg-tertiary tabular-nums">
                    {item.date
                      ? new Date(item.date).toLocaleDateString('ar-EG', {
                          month: 'short',
                          day: 'numeric',
                        })
                      : 'غير محدد'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Card>
  );
}
