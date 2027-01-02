import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  CalendarClock,
  Zap,
  Plus,
  Play,
  ChevronRight,
  ChevronLeft,
  Clock,
  Trash2,
  Check,
  GraduationCap,
  AlertTriangle,
  SkipForward,
  MapPin,
  Download,
  CalendarPlus,
} from 'lucide-react';
import {
  fetchPlannerData,
  saveWeeklyPlan,
  createManualPlannerSession,
  deletePlannerSession,
  markPlannerSessionMissed,
} from '../api/planner.js';
import { formatTimeDisplay, timeToMinutes } from '../api/availability.js';
import {
  generateWeeklyPlanAlgorithm,
  getLocalWeekStartDate,
  formatLocalDateYMD,
  parseSessionNotes,
  INDEX_TO_DAY,
} from '../utils/studyPlanner.js';
import { CLASS_SESSION_TYPES } from '../utils/timetable.js';
import {
  buildWeeklyStudySessionsIcs,
  buildGoogleCalendarUrl,
  downloadIcsFile,
} from '../utils/calendarExport.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useStudySession } from '../context/StudySessionContext.jsx';
import { queryKeys } from '../lib/queryClient.js';
import { Card } from '../components/ui/Card.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmModal } from '../components/ui/ConfirmModal.jsx';
import { PageSkeleton } from '../components/ui/Skeleton.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { cn } from '../utils/cn.js';

const DAY_LABELS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

const REASON_MAP = {
  exam: 'امتحان قريب',
  assign: 'تسليم عاجل',
  diff: 'عبء مرتفع',
  rem: 'محتوى متبقي',
  missed: 'تدارك تفويت',
  urgent_exam: 'امتحان قريب',
  overdue: 'متأخر',
};

function formatTimeRange(startIso, endIso) {
  if (!startIso) return '';
  const s = new Date(startIso);
  const sStr = `${String(s.getHours()).padStart(2, '0')}:${String(s.getMinutes()).padStart(2, '0')}`;
  if (!endIso) return sStr;
  const e = new Date(endIso);
  const eStr = `${String(e.getHours()).padStart(2, '0')}:${String(e.getMinutes()).padStart(2, '0')}`;
  return `${sStr} - ${eStr}`;
}

export default function WeeklyPlannerPage() {
  const { user, profile } = useAuth();
  const { showToast } = useToast();
  const { isSessionActive, startFromPlannedSession } = useStudySession();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const prefSessionMinutes = profile?.default_session_minutes || 45;
  const prefBreakMinutes = profile?.break_minutes || 15;
  const prefDailyCap = profile?.daily_course_cap || 2;

  const [weekStart, setWeekStart] = useState(() => getLocalWeekStartDate(new Date()));
  const weekStartYmd = formatLocalDateYMD(weekStart);
  const [showClasses, setShowClasses] = useState(true);
  const [lastUnderScheduled, setLastUnderScheduled] = useState([]);
  const [startingSessionId, setStartingSessionId] = useState(null);

  const [manualOpen, setManualOpen] = useState(false);
  const [manualForm, setManualForm] = useState({
    courseId: '',
    topicId: '',
    date: weekStartYmd,
    startTime: '09:00',
    endTime: '09:50',
    notes: '',
  });
  const [manualError, setManualError] = useState('');
  const [deletingSession, setDeletingSession] = useState(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.planner(user?.id, weekStartYmd),
    queryFn: async () => {
      const res = await fetchPlannerData(weekStart, user?.id);
      if (res.error) throw res.error;
      return res;
    },
    enabled: Boolean(user?.id),
  });

  const invalidatePlanner = () => {
    qc.invalidateQueries({ queryKey: queryKeys.planner(user?.id, weekStartYmd) });
    qc.invalidateQueries({ queryKey: queryKeys.dashboard(user?.id) });
  };

  const generateMut = useMutation({
    mutationFn: async () => {
      const algo = generateWeeklyPlanAlgorithm({
        weekStartDate: weekStart,
        availabilitySlots: data?.availabilitySlots || [],
        classSchedules: data?.classSchedules || [],
        courses: data?.courses || [],
        exams: data?.exams || [],
        assignments: data?.assignments || [],
        existingSessions: data?.existingSessions || [],
        missedCountsByCourse: data?.missedCountsByCourse || {},
        dailyCap: prefDailyCap,
        sessionMinutes: prefSessionMinutes,
        breakMinutes: prefBreakMinutes,
      });
      const saveRes = await saveWeeklyPlan({
        weekStartDateInput: weekStart,
        planningMode: 'automatic',
        sessions: algo.plannedSessions,
        userId: user?.id,
      });
      return { ...saveRes, underScheduledCourses: algo.underScheduledCourses || [] };
    },
    onSuccess: (res) => {
      if (res.error) {
        showToast(res.error.message || 'حدث خطأ أثناء حفظ الخطة', 'error');
        return;
      }
      setLastUnderScheduled(res.underScheduledCourses || []);
      showToast(`تمت جدولة ${res.savedCount} جلسة مذاكرة بنجاح`, 'success');
      invalidatePlanner();
    },
  });

  const manualMut = useMutation({
    mutationFn: (payload) =>
      createManualPlannerSession({
        ...payload,
        semesterId: data?.currentSemester?.id || null,
        userId: user?.id,
      }),
    onSuccess: (res) => {
      if (res.error) {
        setManualError(res.error.message || 'تعذر حفظ الجلسة');
        return;
      }
      setManualOpen(false);
      showToast('تمت إضافة الجلسة بنجاح', 'success');
      invalidatePlanner();
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id) => deletePlannerSession(id),
    onSuccess: (res) => {
      if (res.error) {
        showToast('تعذر حذف الجلسة', 'error');
        return;
      }
      setDeletingSession(null);
      showToast('تم حذف الجلسة المخططة', 'info');
      invalidatePlanner();
    },
  });

  const missedMut = useMutation({
    mutationFn: (id) => markPlannerSessionMissed(id),
    onSuccess: (res) => {
      if (res.error) {
        showToast('تعذر تحديث حالة الجلسة', 'error');
        return;
      }
      showToast('تم وسم الجلسة كفائتة ليراعيها المحرك في الجدولة القادمة', 'info');
      invalidatePlanner();
    },
  });

  const weekEnd = useMemo(() => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + 6);
    return d;
  }, [weekStart]);

  const formatShortDate = (d) => d.toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' });

  function shiftWeek(days) {
    const next = new Date(weekStart);
    next.setDate(next.getDate() + days);
    setWeekStart(getLocalWeekStartDate(next));
    setLastUnderScheduled([]);
  }

  function openManualModal() {
    setManualForm({
      courseId: '',
      topicId: '',
      date: formatLocalDateYMD(weekStart),
      startTime: '09:00',
      endTime: '09:50',
      notes: '',
    });
    setManualError('');
    setManualOpen(true);
  }

  async function handleStartPlanned(sess) {
    setStartingSessionId(sess.id);
    await startFromPlannedSession(sess);
    setStartingSessionId(null);
  }

  const courseAllocation = useMemo(() => {
    const sessions = data?.existingSessions || [];
    const courses = data?.courses || [];
    const missedMap = data?.missedCountsByCourse || {};
    const stats = new Map();

    courses.forEach((c) => {
      stats.set(c.id, {
        courseId: c.id,
        title: c.title,
        count: 0,
        minutes: 0,
        missed: missedMap[c.id] || 0,
      });
    });

    sessions.forEach((s) => {
      if (!s.course_id || s.status === 'skipped' || s.status === 'missed') return;
      const entry = stats.get(s.course_id) || {
        courseId: s.course_id,
        title: courses.find((c) => c.id === s.course_id)?.title || 'مساق',
        count: 0,
        minutes: 0,
        missed: missedMap[s.course_id] || 0,
      };
      const startMs = new Date(s.scheduled_start).getTime();
      const endMs = s.scheduled_end ? new Date(s.scheduled_end).getTime() : startMs + 45 * 60000;
      const mins = Math.max(0, Math.round((endMs - startMs) / 60000));
      entry.count += 1;
      entry.minutes += mins;
      stats.set(s.course_id, entry);
    });

    return [...stats.values()].filter((e) => e.count > 0 || e.missed > 0);
  }, [data]);

  if (isLoading) return <PageSkeleton cards={3} />;
  if (error) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <ErrorState title="تعذر تحميل جدول المذاكرة" message={error.message} onRetry={refetch} />
      </div>
    );
  }

  const {
    currentSemester,
    courses = [],
    availabilitySlots = [],
    classSchedules = [],
    existingSessions = [],
  } = data || {};

  const selectedCourse = courses.find((c) => String(c.id) === String(manualForm.courseId));
  const todayObj = new Date();
  const nowMs = todayObj.getTime();

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-fg">
            <Calendar size={25} className="text-amber" />
            <span>جدول المذاكرة والتخطيط الأسبوعي</span>
          </h1>
          <p className="mt-1 text-sm text-fg-secondary">
            جدولة موزونة تحترم محاضراتك الثابتة وأوزان الامتحانات والساعات المعتمدة وتعوّض الجلسات الفائتة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface p-1">
            <Button variant="icon" aria-label="الأسبوع السابق" onClick={() => shiftWeek(-7)}>
              <ChevronRight size={16} />
            </Button>
            <span className="px-2 text-xs font-bold text-fg tabular-nums">
              {formatShortDate(weekStart)} - {formatShortDate(weekEnd)}
            </span>
            <Button variant="icon" aria-label="الأسبوع القادم" onClick={() => shiftWeek(7)}>
              <ChevronLeft size={16} />
            </Button>
          </div>

          {classSchedules.length > 0 && (
            <button
              type="button"
              onClick={() => setShowClasses((v) => !v)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                showClasses
                  ? 'border-info/40 bg-elevated text-fg'
                  : 'border-line bg-surface text-fg-secondary hover:text-fg'
              )}
            >
              <CalendarClock size={14} className={showClasses ? 'text-amber' : 'text-fg-tertiary'} />
              <span>المحاضرات الثابتة ({classSchedules.length})</span>
            </button>
          )}

          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const ics = buildWeeklyStudySessionsIcs(existingSessions, courses);
              downloadIcsFile(`mihwar-plan-${weekStartYmd}.ics`, ics);
              showToast('تم تصدير جدول المذاكرة الأسبوعي كملف .ics', 'success');
            }}
            disabled={!currentSemester || existingSessions.length === 0}
          >
            <Download size={15} />
            <span>تصدير .ics</span>
          </Button>

          <Button
            variant="secondary"
            size="sm"
            onClick={openManualModal}
            disabled={!currentSemester || courses.length === 0}
          >
            <Plus size={15} />
            <span>إضافة جلسة يدوية</span>
          </Button>

          <Button
            size="sm"
            onClick={() => generateMut.mutate()}
            loading={generateMut.isPending}
            disabled={!currentSemester || availabilitySlots.length === 0 || courses.length === 0}
          >
            <Zap size={15} />
            <span>{generateMut.isPending ? 'جاري الجدولة...' : 'توليد الخطة التلقائية'}</span>
          </Button>
        </div>
      </header>

      {/* Under-scheduled warning banner */}
      {lastUnderScheduled.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line-amber bg-amber-soft/50 px-4 py-3 text-xs text-amber">
          <div className="flex items-start gap-2">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <div>
              <strong>تنبيه عجز وقت:</strong> المساقات التالية ذات أولوية عالية لكن وقت تفرغك الحالي غير كافٍ لمنحها 90 دقيقة على الأقل:{' '}
              {lastUnderScheduled.map((c) => `${c.title} (${c.scheduledMinutes} د)`).join('، ')}.
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={() => navigate('/availability')}>
            توسيع أوقات التفرغ
          </Button>
        </div>
      )}

      {/* Priority Allocation Summary */}
      {currentSemester && courseAllocation.length > 0 && (
        <Card className="p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-fg">ملخص توزيع الساعات لهذا الأسبوع</span>
              <button
                type="button"
                onClick={() => navigate('/settings')}
                className="rounded-full border border-line bg-elevated px-2.5 py-0.5 text-[11px] font-medium text-fg-secondary hover:border-amber hover:text-amber transition-colors tabular-nums cursor-pointer"
                title="تعديل تفضيلات المذاكرة والجدولة"
              >
                الجلسة: {prefSessionMinutes}د • الراحة: {prefBreakMinutes}د • الحد اليومي: {prefDailyCap}
              </button>
            </div>
            <button
              type="button"
              onClick={() => navigate('/availability?tab=classes')}
              className="text-[11px] font-semibold text-amber hover:underline cursor-pointer"
            >
              إدارة جدول المحاضرات
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {courseAllocation.map((item) => (
              <div
                key={item.courseId}
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-elevated/60 px-3 py-1.5 text-xs"
              >
                <span className="font-semibold text-fg">{item.title}</span>
                <span className="font-mono text-fg-secondary tabular-nums">
                  {item.count}ج • {(item.minutes / 60).toFixed(1)}س
                </span>
                {item.missed > 0 && (
                  <Badge variant="coral" className="text-[10px] px-1.5 py-0 tabular-nums">
                    فائتة: {item.missed}
                  </Badge>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {!currentSemester ? (
        <EmptyState
          icon={<GraduationCap size={30} />}
          title="لا يوجد فصل دراسي نشط حالياً"
          description="يتطلب جدول المذاكرة تعيين فصل دراسي نشط لبدء الجدولة الذكية."
          action={<Button onClick={() => navigate('/semesters')}>الانتقال لإدارة الفصول</Button>}
        />
      ) : availabilitySlots.length === 0 ? (
        <EmptyState
          icon={<Clock size={30} />}
          title="لم تعيّن أوقات تفرغك الأسبوعية بعد"
          description="تعتمد الخوارزمية الموزونة على فترات تفرغك لتوزيع الجلسات دون تعارض. يمكنك أيضاً إضافتها تلقائياً من جدول المحاضرات."
          action={
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button onClick={() => navigate('/availability')}>إضافة أوقات التفرغ</Button>
              <Button variant="secondary" onClick={() => navigate('/availability?tab=classes')}>
                جدول المحاضرات الثابت
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          {DAY_LABELS.map((dayLabel, i) => {
            const colDate = new Date(weekStart);
            colDate.setDate(colDate.getDate() + i);
            const dayKey = INDEX_TO_DAY[i];
            const isToday =
              colDate.getDate() === todayObj.getDate() &&
              colDate.getMonth() === todayObj.getMonth() &&
              colDate.getFullYear() === todayObj.getFullYear();

            const daySessions = existingSessions
              .filter((s) => {
                const sd = new Date(s.scheduled_start);
                return (
                  sd.getDate() === colDate.getDate() &&
                  sd.getMonth() === colDate.getMonth() &&
                  sd.getFullYear() === colDate.getFullYear()
                );
              })
              .map((sess) => {
                const sd = new Date(sess.scheduled_start);
                return {
                  kind: 'session',
                  sortMins: sd.getHours() * 60 + sd.getMinutes(),
                  item: sess,
                };
              });

            const dayClasses = showClasses
              ? classSchedules
                  .filter((cls) => cls.day_of_week === dayKey)
                  .map((cls) => ({
                    kind: 'class',
                    sortMins: timeToMinutes(cls.start_time),
                    item: cls,
                  }))
              : [];

            const timelineItems = [...daySessions, ...dayClasses].sort(
              (a, b) => a.sortMins - b.sortMins
            );

            return (
              <div
                key={dayLabel}
                className={cn(
                  'flex flex-col gap-3 rounded-2xl border p-3',
                  isToday ? 'border-amber/60 bg-amber-soft/20' : 'border-line bg-surface'
                )}
              >
                <div className="flex items-center justify-between border-b border-line-subtle pb-2">
                  <div>
                    <div className={cn('text-sm font-bold', isToday ? 'text-amber' : 'text-fg')}>
                      {dayLabel}
                    </div>
                    <div className="text-[11px] text-fg-tertiary tabular-nums">
                      {formatShortDate(colDate)}
                    </div>
                  </div>
                  {isToday && <Badge variant="amber">اليوم</Badge>}
                </div>

                <div className="flex min-h-36 flex-col gap-2">
                  {timelineItems.length === 0 ? (
                    <div className="py-8 text-center text-xs text-fg-tertiary">لا توجد جلسات</div>
                  ) : (
                    timelineItems.map((entry) => {
                      if (entry.kind === 'class') {
                        const cls = entry.item;
                        const typeMeta = CLASS_SESSION_TYPES[cls.session_type] || CLASS_SESSION_TYPES.lecture;
                        return (
                          <div
                            key={`cls-${cls.id}`}
                            className="rounded-xl border border-dashed border-line-strong bg-canvas/70 p-2.5 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-1 text-[10px]">
                              <span className="inline-flex items-center gap-1 font-bold text-fg-secondary">
                                <CalendarClock size={11} className="text-amber" />
                                <span>{typeMeta.label}</span>
                              </span>
                              <span className="font-mono text-fg-tertiary bidi-plaintext" dir="ltr">
                                {formatTimeDisplay(cls.start_time)} - {formatTimeDisplay(cls.end_time)}
                              </span>
                            </div>
                            <div className="text-xs font-semibold text-fg leading-snug">
                              {cls.courses?.title || 'محاضرة ثابتة'}
                            </div>
                            {cls.location && (
                              <div className="flex items-center gap-1 text-[10px] text-fg-tertiary truncate">
                                <MapPin size={10} className="shrink-0" />
                                <span className="truncate">{cls.location}</span>
                              </div>
                            )}
                          </div>
                        );
                      }

                      const sess = entry.item;
                      const meta = parseSessionNotes(sess.notes);
                      const isCompleted =
                        sess.status === 'completed' || sess.status === 'partially_completed';
                      const isMissed = sess.status === 'missed' || sess.status === 'skipped';
                      const isPastPlanned =
                        sess.status === 'planned' &&
                        !meta.is_live &&
                        sess.scheduled_end &&
                        new Date(sess.scheduled_end).getTime() < nowMs;
                      const reasonRaw = meta.reasonBadgeText || '';
                      const reason = REASON_MAP[reasonRaw] || reasonRaw;
                      const courseTitle =
                        meta.courseTitle ||
                        courses.find((c) => c.id === sess.course_id)?.title ||
                        'مساق دراسي';
                      const topicTitle = meta.topicTitle || 'موضوع عام';

                      return (
                        <div
                          key={sess.id}
                          className={cn(
                            'rounded-xl border p-2.5 space-y-2',
                            isCompleted
                              ? 'border-emerald/30 bg-emerald-soft/60'
                              : isMissed
                              ? 'border-coral/35 bg-coral-soft/40 opacity-85'
                              : meta.is_manual
                              ? 'border-info/30 bg-elevated/80'
                              : 'border-line-amber/60 bg-elevated/60'
                          )}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10px]">
                            <span className="truncate font-bold text-amber">{courseTitle}</span>
                            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-fg-tertiary bidi-plaintext" dir="ltr">
                              {formatTimeRange(sess.scheduled_start, sess.scheduled_end)}
                            </span>
                          </div>

                          <div className="text-xs font-semibold text-fg leading-snug">{topicTitle}</div>

                          <div className="flex flex-wrap items-center gap-1">
                            {meta.is_manual && <Badge variant="info" className="text-[10px] px-1.5 py-0">يدوية</Badge>}
                            {meta.is_live && <Badge variant="coral" className="text-[10px] px-1.5 py-0">حية</Badge>}
                            {isMissed && <Badge variant="coral" className="text-[10px] px-1.5 py-0">فائتة</Badge>}
                            {reason && !isMissed && (
                              <Badge variant="amber" className="text-[10px] px-1.5 py-0">{reason}</Badge>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-1 border-t border-line-subtle pt-1.5">
                            {isCompleted ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald">
                                <Check size={12} /> منجزة
                              </span>
                            ) : isMissed ? (
                              <span className="text-[10px] text-coral font-medium">ستُعوَّض تلقائياً</span>
                            ) : meta.is_live ? (
                              <span className="text-[10px] font-bold text-coral">قيد التشغيل</span>
                            ) : (
                              <Button
                                size="sm"
                                variant="primary"
                                className="h-6 px-2 text-[10px]"
                                disabled={isSessionActive || startingSessionId === sess.id}
                                loading={startingSessionId === sess.id}
                                title={isSessionActive ? 'لديك جلسة مذاكرة نشطة حالياً' : 'ابدأ الجلسة الآن'}
                                onClick={() => handleStartPlanned(sess)}
                              >
                                <Play size={10} />
                                <span>ابدأ</span>
                              </Button>
                            )}

                            {!isCompleted && !meta.is_live && (
                              <div className="flex items-center gap-0.5">
                                {sess.scheduled_start && (
                                  <a
                                    href={buildGoogleCalendarUrl({
                                      title: `مذاكرة: ${courseTitle} — ${topicTitle}`,
                                      startDate: sess.scheduled_start,
                                      endDate: sess.scheduled_end,
                                      details: meta.userNotes || 'جلسة مذاكرة مجدولة عبر منصة مِحْوَر.',
                                    })}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title="إضافة إلى تقويم Google"
                                    aria-label="إضافة إلى تقويم Google"
                                    className="inline-flex h-6 w-6 items-center justify-center rounded-md text-fg-tertiary hover:bg-elevated hover:text-amber transition-colors"
                                  >
                                    <CalendarPlus size={12} />
                                  </a>
                                )}
                                {isPastPlanned && (
                                  <Button
                                    variant="icon"
                                    className="h-6 w-6 text-amber hover:bg-amber-soft"
                                    title="تحديد الجلسة كفائتة لتعويضها"
                                    aria-label="تحديد الجلسة كفائتة"
                                    disabled={missedMut.isPending}
                                    onClick={() => missedMut.mutate(sess.id)}
                                  >
                                    <SkipForward size={12} />
                                  </Button>
                                )}
                                <Button
                                  variant="icon"
                                  className="h-6 w-6 text-danger hover:bg-danger-soft"
                                  aria-label="حذف الجلسة المخططة"
                                  onClick={() => setDeletingSession(sess)}
                                >
                                  <Trash2 size={12} />
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Manual Session Modal */}
      <Modal
        open={manualOpen}
        onOpenChange={setManualOpen}
        maxWidth="max-w-md"
        title="إضافة جلسة مذاكرة يدوية"
        description="حدد المساق والتوقيت لإدراج جلسة مخصصة في جدولك دون تعارض مع جلساتك أو محاضراتك."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualForm.courseId) {
              setManualError('يرجى اختيار المساق الدراسي.');
              return;
            }
            const scheduledStart = new Date(`${manualForm.date}T${manualForm.startTime}:00`).toISOString();
            const scheduledEnd = new Date(`${manualForm.date}T${manualForm.endTime}:00`).toISOString();
            if (new Date(scheduledEnd) <= new Date(scheduledStart)) {
              setManualError('وقت نهاية الجلسة يجب أن يكون بعد وقت البداية.');
              return;
            }
            const chosenTopic = selectedCourse?.topics?.find((t) => String(t.id) === String(manualForm.topicId));
            setManualError('');
            manualMut.mutate({
              courseId: manualForm.courseId,
              courseTitle: selectedCourse?.title || '',
              topicId: manualForm.topicId || null,
              topicTitle: chosenTopic?.title || 'مذاكرة عامة للمساق',
              scheduledStart,
              scheduledEnd,
              notes: manualForm.notes.trim(),
            });
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label htmlFor="ms-course" className="block text-xs font-semibold text-fg">
              المساق الدراسي *
            </label>
            <select
              id="ms-course"
              value={manualForm.courseId}
              onChange={(e) => setManualForm((f) => ({ ...f, courseId: e.target.value, topicId: '' }))}
              required
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg"
            >
              <option value="">اختر المساق الدراسي...</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ms-topic" className="block text-xs font-semibold text-fg">
              الموضوع المستهدف
            </label>
            <select
              id="ms-topic"
              value={manualForm.topicId}
              onChange={(e) => setManualForm((f) => ({ ...f, topicId: e.target.value }))}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg"
            >
              <option value="">مذاكرة عامة للمساق</option>
              {(selectedCourse?.topics || []).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ms-date" className="block text-xs font-semibold text-fg">
              تاريخ الجلسة *
            </label>
            <input
              id="ms-date"
              type="date"
              dir="ltr"
              value={manualForm.date}
              onChange={(e) => setManualForm((f) => ({ ...f, date: e.target.value }))}
              required
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg bidi-plaintext"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="ms-start" className="block text-xs font-semibold text-fg">
                وقت البداية *
              </label>
              <input
                id="ms-start"
                type="time"
                dir="ltr"
                value={manualForm.startTime}
                onChange={(e) => setManualForm((f) => ({ ...f, startTime: e.target.value }))}
                required
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg bidi-plaintext"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ms-end" className="block text-xs font-semibold text-fg">
                وقت النهاية *
              </label>
              <input
                id="ms-end"
                type="time"
                dir="ltr"
                value={manualForm.endTime}
                onChange={(e) => setManualForm((f) => ({ ...f, endTime: e.target.value }))}
                required
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg bidi-plaintext"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ms-notes" className="block text-xs font-semibold text-fg">
              ملاحظات الجلسة (اختياري)
            </label>
            <input
              id="ms-notes"
              type="text"
              value={manualForm.notes}
              onChange={(e) => setManualForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="مثال: التركيز على حل أسئلة الفصل الأول"
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-tertiary"
            />
          </div>

          {manualError && <p className="text-xs text-danger">{manualError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setManualOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" loading={manualMut.isPending}>
              حفظ الجلسة
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deletingSession)}
        onOpenChange={(open) => !open && setDeletingSession(null)}
        title="تأكيد حذف الجلسة"
        description="هل أنت متأكد من حذف هذه الجلسة المخططة من جدولك الأسبوعي؟"
        confirmLabel="حذف الجلسة"
        loading={deleteMut.isPending}
        onConfirm={() => deletingSession && deleteMut.mutate(deletingSession.id)}
      />
    </div>
  );
}
