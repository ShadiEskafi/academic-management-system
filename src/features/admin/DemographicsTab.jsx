import { GraduationCap, BookOpen } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';

export function DemographicsTab({ metrics }) {
  const uniEntries = Object.entries(metrics.uniMap || {}).sort((a, b) => b[1] - a[1]);
  const majorEntries = Object.entries(metrics.majorMap || {}).sort((a, b) => b[1] - a[1]);
  const total = metrics.totalWaitlist || 1;

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-bold text-fg">
            <GraduationCap size={18} className="text-amber" />
            <span>توزيع الطلاب حسب الجامعات</span>
          </h3>
          <span className="text-xs text-fg-tertiary tabular-nums">{uniEntries.length} جامعة</span>
        </div>

        {uniEntries.length === 0 ? (
          <p className="text-sm text-fg-secondary">لا توجد بيانات متاحة حالياً.</p>
        ) : (
          <div className="space-y-3">
            {uniEntries.map(([uni, count]) => {
              const pct = ((count / total) * 100).toFixed(1);
              return (
                <div key={uni} className="space-y-1">
                  <div className="flex justify-between gap-2 text-xs">
                    <span className="font-semibold text-fg">{uni}</span>
                    <span className="text-fg-secondary tabular-nums">
                      {count} طالب ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
                    <div className="h-full rounded-full bg-amber" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-bold text-fg">
            <BookOpen size={18} className="text-coral" />
            <span>توزيع الطلاب حسب التخصص</span>
          </h3>
          <span className="text-xs text-fg-tertiary tabular-nums">{majorEntries.length} تخصص</span>
        </div>

        {majorEntries.length === 0 ? (
          <p className="text-sm text-fg-secondary">لا توجد بيانات متاحة حالياً.</p>
        ) : (
          <div className="space-y-3">
            {majorEntries.map(([major, count]) => {
              const pct = ((count / total) * 100).toFixed(1);
              return (
                <div key={major} className="space-y-1">
                  <div className="flex justify-between gap-2 text-xs">
                    <span className="font-semibold text-fg">{major}</span>
                    <span className="text-fg-secondary tabular-nums">
                      {count} طالب ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
                    <div className="h-full rounded-full bg-coral" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
