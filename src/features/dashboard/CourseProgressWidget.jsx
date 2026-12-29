import { useNavigate } from 'react-router-dom';
import { BookOpen, ChevronLeft, Bookmark } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';

export function CourseProgressWidget({ courses = [], semesterId = '' }) {
  const navigate = useNavigate();

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-fg">
          <BookOpen size={19} className="text-amber" />
          <span>التقدم في المواد الدراسية</span>
        </h2>
        {semesterId && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => navigate(`/semesters/${semesterId}/courses`)}
          >
            عرض جميع المواد
          </Button>
        )}
      </div>

      {courses.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-sm text-fg-secondary mb-4">لا توجد مواد مسجلة في هذا الفصل بعد</p>
          {semesterId && (
            <Button size="sm" onClick={() => navigate(`/semesters/${semesterId}/courses`)}>
              إضافة مادة دراسية جديدة
            </Button>
          )}
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => {
            const pct = Math.min(100, Math.max(0, Number(course.progressPercentage ?? course.progress ?? 0)));
            return (
              <Card
                key={course.id}
                interactive
                onClick={() => semesterId && navigate(`/semesters/${semesterId}/courses/${course.id}`)}
                className="flex flex-col justify-between gap-4 p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-fg leading-snug">{course.title}</h3>
                    <Badge variant="amber" className="tabular-nums bidi-plaintext" dir="ltr">
                      {course.credit_hours ?? 3} CH
                    </Badge>
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs text-fg-secondary">
                      <span>نسبة الإنجاز</span>
                      <span className="font-bold text-fg tabular-nums">
                        {pct}% ({course.completedTopics ?? 0}/{course.totalTopics ?? 0})
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-emerald to-amber transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-line-subtle pt-3">
                  <div className="min-w-0">
                    <span className="block text-[11px] text-fg-tertiary">الموضوع الحالي:</span>
                    <span className="block truncate text-xs font-semibold text-fg">
                      {course.current_position_topic_title || 'لا يوجد موضع محدد'}
                    </span>
                    {course.current_position_checkpoint && (
                      <span className="mt-0.5 inline-flex max-w-full items-center gap-1 truncate text-[11px] font-medium text-amber">
                        <Bookmark size={11} className="shrink-0" />
                        <span className="truncate">آخر توقف: {course.current_position_checkpoint}</span>
                      </span>
                    )}
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-amber">
                    تابع
                    <ChevronLeft size={14} />
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
