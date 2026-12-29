import { useState } from 'react';
import { Play, Zap, Clock } from 'lucide-react';
import { Card } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { useStudySession } from '../../context/StudySessionContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';

export function ActiveSessionWidget({ courses = [] }) {
  const { activeSession, startSession } = useStudySession();
  const { showToast } = useToast();

  const [courseId, setCourseId] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [starting, setStarting] = useState(false);

  if (activeSession) {
    return (
      <Card className="flex flex-wrap items-center justify-between gap-4 border-line-amber bg-amber-soft/60 p-5">
        <div className="flex items-center gap-4">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber text-on-amber">
            <Play size={18} />
            <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-surface bg-emerald mihwar-live-dot" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="amber">جلسة نشطة حالياً</Badge>
              {activeSession.course_title && (
                <span className="text-xs text-fg-secondary">{activeSession.course_title}</span>
              )}
            </div>
            <h3 className="mt-1 text-base font-bold text-fg">
              {activeSession.topic_title || 'موضوع عام'}
            </h3>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-fg-secondary">
          <Clock size={14} className="text-amber" />
          <span>الجلسة قيد التتبع في الشريط العائم</span>
        </div>
      </Card>
    );
  }

  async function handleStart() {
    if (!courseId) {
      showToast('يرجى اختيار المساق الدراسي لبدء الجلسة', 'warning');
      return;
    }
    const course = courses.find((c) => c.id === courseId);
    setStarting(true);
    await startSession({
      courseId,
      courseTitle: course?.title || '',
      topicId: course?.current_position_topic_id || null,
      topicTitle: course?.current_position_topic_title || 'مذاكرة عامة',
      durationMinutes: Number(durationMinutes) || 0,
    });
    setStarting(false);
  }

  return (
    <Card className="flex flex-wrap items-center justify-between gap-4 border-dashed p-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-soft text-amber">
          <Zap size={20} />
        </div>
        <div>
          <h3 className="text-sm font-bold text-fg">بدء جلسة مذاكرة سريعة</h3>
          <p className="text-xs text-fg-secondary">اختر مادة وابدأ تتبع وقت التركيز والإنجاز فوراً</p>
        </div>
      </div>

      <div className="flex flex-1 flex-wrap items-center justify-end gap-2.5">
        <select
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          className="min-w-44 rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-fg focus:border-amber focus:outline-none"
        >
          <option value="">اختر المساق الدراسي...</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>

        <select
          value={durationMinutes}
          onChange={(e) => setDurationMinutes(Number(e.target.value))}
          className="rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-fg focus:border-amber focus:outline-none"
        >
          <option value={25}>25 دقيقة (بومودورو)</option>
          <option value={45}>45 دقيقة (قياسية)</option>
          <option value={60}>60 دقيقة (ساعة كاملة)</option>
          <option value={90}>90 دقيقة (عميقة)</option>
          <option value={0}>جلسة مفتوحة</option>
        </select>

        <Button size="sm" onClick={handleStart} loading={starting}>
          <Play size={14} />
          <span>انطلاق</span>
        </Button>
      </div>
    </Card>
  );
}
