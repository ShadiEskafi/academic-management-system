import { BarChart3 } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';
import { cn } from '../../utils/cn.js';

const DAY_LABELS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export function WeeklyActivityWidget({ weeklyStats = {} }) {
  const {
    hoursByDay = [0, 0, 0, 0, 0, 0, 0],
    totalHours = '0.0',
    targetWeeklyHours = '0.0',
  } = weeklyStats;

  const todayIndex = new Date().getDay();
  const maxVal = Math.max(...hoursByDay, 4);

  return (
    <Card className="flex h-full flex-col p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold text-fg">
          <BarChart3 size={18} className="text-amber" />
          <span>النشاط الأسبوعي</span>
        </h2>
        <div className="flex items-center gap-3 text-xs text-fg-secondary">
          <span>
            الإجمالي: <strong className="text-fg tabular-nums">{totalHours} س</strong>
          </span>
          <span className="text-fg-tertiary">|</span>
          <span>
            المستهدف: <strong className="text-amber tabular-nums">{targetWeeklyHours} س</strong>
          </span>
        </div>
      </div>

      <div className="flex flex-1 items-end gap-2.5 border-b border-dashed border-line pb-3 pt-4 min-h-48">
        {hoursByDay.map((val, idx) => {
          const isToday = idx === todayIndex;
          const pct = Math.min(100, Math.max(6, (val / maxVal) * 100));

          return (
            <div key={DAY_LABELS[idx]} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
              <span
                className={cn(
                  'text-[11px] font-bold tabular-nums',
                  isToday ? 'text-amber' : 'text-fg-tertiary'
                )}
              >
                {val > 0 ? `${val}` : ''}
              </span>

              <div className="relative flex w-full max-w-8 flex-1 items-end">
                <div
                  style={{ height: `${pct}%` }}
                  className={cn(
                    'w-full rounded-t-lg transition-all duration-300',
                    isToday
                      ? 'bg-gradient-to-t from-amber-pressed to-amber'
                      : val > 0
                      ? 'bg-emerald/75'
                      : 'bg-elevated'
                  )}
                />
                {isToday && (
                  <span className="absolute -top-2 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-amber" />
                )}
              </div>

              <span
                className={cn(
                  'text-[11px]',
                  isToday ? 'font-bold text-amber' : 'text-fg-secondary'
                )}
              >
                {DAY_LABELS[idx]}
              </span>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex items-center justify-between text-[11px] text-fg-tertiary">
        <span>النقطة العنبرية تمثل اليوم الحالي</span>
        <span>محدّث تلقائياً مع كل جلسة مكتملة</span>
      </div>
    </Card>
  );
}
