import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  CalendarClock,
  Plus,
  Edit3,
  Trash2,
  MapPin,
  Wand2,
  AlertTriangle,
  Check,
  GraduationCap,
  Download,
} from 'lucide-react';
import { supabase } from '../../api/supabaseClient.js';
import {
  DAYS_OF_WEEK,
  formatTimeDisplay,
  calculateSlotDurationMinutes,
  hasSlotOverlap,
} from '../../api/availability.js';
import {
  fetchClassSchedules,
  createClassSchedule,
  updateClassSchedule,
  deleteClassSchedule,
} from '../../api/classSchedules.js';
import { CLASS_SESSION_TYPES } from '../../utils/timetable.js';
import { buildClassSchedulesIcs, downloadIcsFile } from '../../utils/calendarExport.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmModal } from '../../components/ui/ConfirmModal.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { AutoFreeSlotsModal } from './AutoFreeSlotsModal.jsx';

function ClassScheduleForm({
  semesterId,
  courses,
  existingSchedules,
  editing,
  initialDay,
  onClose,
  onSaved,
}) {
  const { user } = useAuth();
  const [courseId, setCourseId] = useState(editing?.course_id || courses[0]?.id || '');
  const [dayOfWeek, setDayOfWeek] = useState(editing?.day_of_week || initialDay || 'sunday');
  const [startTime, setStartTime] = useState(
    editing ? formatTimeDisplay(editing.start_time) : '09:00'
  );
  const [endTime, setEndTime] = useState(
    editing ? formatTimeDisplay(editing.end_time) : '10:30'
  );
  const [sessionType, setSessionType] = useState(editing?.session_type || 'lecture');
  const [location, setLocation] = useState(editing?.location || '');
  const [formError, setFormError] = useState('');

  const durationMins = calculateSlotDurationMinutes(startTime, endTime);
  const sameDay = existingSchedules.filter((s) => s.day_of_week === dayOfWeek);
  const isOverlapping =
    durationMins > 0 && hasSlotOverlap(startTime, endTime, sameDay, editing?.id || null);

  const saveMut = useMutation({
    mutationFn: (payload) =>
      editing
        ? updateClassSchedule(editing.id, payload, user?.id)
        : createClassSchedule(payload, user?.id),
    onSuccess: (res) => {
      if (res.error) {
        setFormError(res.error.message || 'فشل حفظ الموعد');
        return;
      }
      onSaved(Boolean(editing));
      onClose();
    },
  });

  function handleSubmit(e) {
    e.preventDefault();
    if (!courseId) {
      setFormError('يرجى اختيار المساق الدراسي.');
      return;
    }
    if (durationMins <= 0) {
      setFormError('وقت النهاية يجب أن يكون بعد وقت البداية.');
      return;
    }
    if (isOverlapping) {
      setFormError('تتعارض هذه المحاضرة مع موعد آخر في نفس اليوم.');
      return;
    }
    setFormError('');
    saveMut.mutate({
      semesterId,
      courseId,
      dayOfWeek,
      startTime,
      endTime,
      sessionType,
      location: location.trim(),
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="cls-course" className="block text-xs font-semibold text-fg">
          المساق الدراسي *
        </label>
        <select
          id="cls-course"
          value={courseId}
          onChange={(e) => setCourseId(e.target.value)}
          required
          className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
        >
          <option value="">اختر المساق...</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="cls-day" className="block text-xs font-semibold text-fg">
            اليوم *
          </label>
          <select
            id="cls-day"
            value={dayOfWeek}
            onChange={(e) => setDayOfWeek(e.target.value)}
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
          >
            {DAYS_OF_WEEK.map((d) => (
              <option key={d.key} value={d.key}>
                {d.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cls-type" className="block text-xs font-semibold text-fg">
            نوع اللقاء
          </label>
          <select
            id="cls-type"
            value={sessionType}
            onChange={(e) => setSessionType(e.target.value)}
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
          >
            {Object.entries(CLASS_SESSION_TYPES).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="cls-start" className="block text-xs font-semibold text-fg">
            من الساعة *
          </label>
          <input
            id="cls-start"
            type="time"
            dir="ltr"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            required
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg bidi-plaintext"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cls-end" className="block text-xs font-semibold text-fg">
            إلى الساعة *
          </label>
          <input
            id="cls-end"
            type="time"
            dir="ltr"
            value={endTime}
            onChange={(e) => setEndTime(e.target.value)}
            required
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg bidi-plaintext"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="cls-loc" className="block text-xs font-semibold text-fg">
          القاعة / المكان (اختياري)
        </label>
        <input
          id="cls-loc"
          type="text"
          maxLength={120}
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="مثال: قاعة K302 أو معمل الحاسوب 2"
          className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
        />
      </div>

      <div className="rounded-xl border border-line bg-elevated/60 px-3.5 py-2.5 text-xs">
        {durationMins <= 0 ? (
          <span className="inline-flex items-center gap-1.5 text-danger">
            <AlertTriangle size={14} />
            وقت النهاية يجب أن يكون بعد وقت البداية.
          </span>
        ) : isOverlapping ? (
          <span className="inline-flex items-center gap-1.5 text-danger">
            <AlertTriangle size={14} />
            يتعارض هذا الموعد مع محاضرة أخرى مسجلة في نفس اليوم.
          </span>
        ) : (
          <span className="text-fg-secondary">
            مدة اللقاء:{' '}
            <strong className="text-amber font-bold tabular-nums">
              {Math.floor(durationMins / 60)} ساعة
              {durationMins % 60 > 0 ? ` و ${durationMins % 60} دقيقة` : ''}
            </strong>
          </span>
        )}
      </div>

      {formError && <p className="text-xs text-danger">{formError}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose}>
          إلغاء
        </Button>
        <Button
          type="submit"
          loading={saveMut.isPending}
          disabled={durationMins <= 0 || isOverlapping || !courseId}
        >
          {editing ? <Check size={15} /> : <Plus size={15} />}
          <span>{editing ? 'حفظ التعديلات' : 'إضافة المحاضرة'}</span>
        </Button>
      </div>
    </form>
  );
}

export function ClassTimetableTab({ existingAvailability = [], onSwitchToAvailability }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [initialDay, setInitialDay] = useState('sunday');
  const [deleting, setDeleting] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [autoModalOpen, setAutoModalOpen] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['timetable', user?.id],
    queryFn: async () => {
      const { data: sem, error: semErr } = await supabase
        .from('semesters')
        .select('*')
        .eq('user_id', user.id)
        .eq('is_current', true)
        .maybeSingle();
      if (semErr) throw semErr;
      if (!sem) return { semester: null, courses: [], schedules: [] };

      const [coursesRes, schedRes] = await Promise.all([
        supabase
          .from('courses')
          .select('id, title, color')
          .eq('semester_id', sem.id)
          .order('created_at', { ascending: false }),
        fetchClassSchedules(sem.id, user.id),
      ]);
      if (coursesRes.error) throw coursesRes.error;
      if (schedRes.error) throw schedRes.error;

      return {
        semester: sem,
        courses: coursesRes.data || [],
        schedules: schedRes.schedules || [],
      };
    },
    enabled: Boolean(user?.id),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['timetable', user?.id] });
    qc.invalidateQueries({ queryKey: ['classSchedules'] });
    qc.invalidateQueries({ queryKey: ['planner', user?.id] });
  };

  const deleteMut = useMutation({
    mutationFn: (id) => deleteClassSchedule(id),
    onSuccess: (res) => {
      if (res.error) {
        setDeleteError(res.error.message || 'فشل حذف الموعد');
        return;
      }
      setDeleting(null);
      showToast('تم حذف المحاضرة من الجدول', 'info');
      invalidate();
    },
  });

  if (error) {
    return <ErrorState title="تعذر تحميل جدول المحاضرات" message={error.message} onRetry={refetch} />;
  }

  if (isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {Array.from({ length: 7 }).map((_, i) => (
          <Card key={i} className="h-44 animate-pulse bg-elevated/40" />
        ))}
      </div>
    );
  }

  const { semester, courses = [], schedules = [] } = data || {};

  if (!semester) {
    return (
      <EmptyState
        icon={<GraduationCap size={30} />}
        title="لا يوجد فصل دراسي نشط حالياً"
        description="أنشئ أو فعّل فصلاً دراسياً أولاً لتتمكن من بناء جدول محاضراتك الثابت."
        action={<Button onClick={() => navigate('/semesters')}>إدارة الفصول الدراسية</Button>}
      />
    );
  }

  if (courses.length === 0) {
    return (
      <EmptyState
        icon={<CalendarClock size={30} />}
        title="أضف مساقاتك الدراسية أولاً"
        description="يرتبط جدول المحاضرات الثابت بمساقات فصلك النشط لتجنّب تعارض جلسات المذاكرة."
        action={
          <Button onClick={() => navigate(`/semesters/${semester.id}/courses`)}>
            إضافة المساقات
          </Button>
        }
      />
    );
  }

  const totalMins = schedules.reduce(
    (sum, s) => sum + calculateSlotDurationMinutes(s.start_time, s.end_time),
    0
  );
  const totalHours = (totalMins / 60).toFixed(1);

  return (
    <div className="space-y-5">
      <Card className="flex flex-wrap items-center justify-between gap-4 border-line-amber bg-amber-soft/25 p-5">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-soft text-amber">
            <CalendarClock size={22} />
          </div>
          <div>
            <span className="block text-xs font-semibold text-fg-secondary">
              إجمالي ساعات المحاضرات الأسبوعية ({semester.title})
            </span>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-2xl font-extrabold text-fg tabular-nums">{totalHours} ساعة</span>
              <Badge variant="neutral" className="tabular-nums">
                {schedules.length} لقاء / أسبوع
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              const ics = buildClassSchedulesIcs(schedules, semester);
              downloadIcsFile(`mihwar-timetable-${semester.title || 'semester'}.ics`, ics);
              showToast('تم تصدير جدول المحاضرات كملف .ics', 'success');
            }}
            disabled={schedules.length === 0}
          >
            <Download size={15} />
            <span>تصدير .ics</span>
          </Button>
          <Button
            variant="secondary"
            onClick={() => setAutoModalOpen(true)}
            disabled={schedules.length === 0}
          >
            <Wand2 size={15} className="text-amber" />
            <span>استنتاج أوقات التفرغ تلقائياً</span>
          </Button>
          <Button
            onClick={() => {
              setEditing(null);
              setInitialDay('sunday');
              setModalOpen(true);
            }}
          >
            <Plus size={16} />
            <span>إضافة محاضرة</span>
          </Button>
        </div>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {DAYS_OF_WEEK.map((day) => {
          const dayItems = schedules.filter((s) => s.day_of_week === day.key);
          const dayMins = dayItems.reduce(
            (sum, s) => sum + calculateSlotDurationMinutes(s.start_time, s.end_time),
            0
          );

          return (
            <Card key={day.key} className="flex flex-col gap-3 p-3.5">
              <div className="flex items-center justify-between border-b border-line-subtle pb-2.5">
                <div className="space-y-1">
                  <strong className="block text-sm font-bold text-fg">{day.label}</strong>
                  <Badge variant={dayMins > 0 ? 'info' : 'neutral'} className="tabular-nums">
                    {dayMins > 0 ? `${(dayMins / 60).toFixed(1)} س` : 'بدون محاضرات'}
                  </Badge>
                </div>
                <Button
                  variant="icon"
                  aria-label={`إضافة محاضرة ليوم ${day.label}`}
                  onClick={() => {
                    setEditing(null);
                    setInitialDay(day.key);
                    setModalOpen(true);
                  }}
                  className="border border-line bg-elevated"
                >
                  <Plus size={14} />
                </Button>
              </div>

              <div className="flex min-h-24 flex-col gap-2">
                {dayItems.length === 0 ? (
                  <p className="py-5 text-center text-xs text-fg-tertiary">لا توجد محاضرات</p>
                ) : (
                  dayItems.map((cls) => {
                    const typeMeta = CLASS_SESSION_TYPES[cls.session_type] || CLASS_SESSION_TYPES.lecture;
                    const courseTitle = cls.courses?.title || 'مساق دراسي';
                    return (
                      <div
                        key={cls.id}
                        className="rounded-xl border border-line bg-elevated/60 p-2.5 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-1">
                          <span className="text-xs font-bold text-fg leading-snug">{courseTitle}</span>
                          <Badge variant={typeMeta.variant} className="shrink-0 text-[10px] px-1.5 py-0">
                            {typeMeta.label}
                          </Badge>
                        </div>

                        <div className="font-mono text-[11px] font-semibold text-amber bidi-plaintext" dir="ltr">
                          {formatTimeDisplay(cls.start_time)} - {formatTimeDisplay(cls.end_time)}
                        </div>

                        {cls.location && (
                          <div className="flex items-center gap-1 text-[11px] text-fg-secondary truncate">
                            <MapPin size={11} className="shrink-0 text-fg-tertiary" />
                            <span className="truncate">{cls.location}</span>
                          </div>
                        )}

                        <div className="flex justify-end gap-1 border-t border-line-subtle pt-1.5">
                          <Button
                            variant="icon"
                            className="h-6 w-6"
                            aria-label="تعديل المحاضرة"
                            onClick={() => {
                              setEditing(cls);
                              setInitialDay(cls.day_of_week);
                              setModalOpen(true);
                            }}
                          >
                            <Edit3 size={12} />
                          </Button>
                          <Button
                            variant="icon"
                            className="h-6 w-6 text-danger hover:bg-danger-soft"
                            aria-label="حذف المحاضرة"
                            onClick={() => {
                              setDeleteError('');
                              setDeleting(cls);
                            }}
                          >
                            <Trash2 size={12} />
                          </Button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        maxWidth="max-w-md"
        title={editing ? 'تعديل موعد المحاضرة' : 'إضافة محاضرة ثابتة'}
        description="تُستبعد هذه المواعيد تلقائياً من خطة المذاكرة الأسبوعية وتُستخدم لاستنتاج أوقات التفرغ."
      >
        {modalOpen && (
          <ClassScheduleForm
            key={editing?.id || `new-${initialDay}`}
            semesterId={semester.id}
            courses={courses}
            existingSchedules={schedules}
            editing={editing}
            initialDay={initialDay}
            onClose={() => setModalOpen(false)}
            onSaved={(wasEdit) => {
              showToast(wasEdit ? 'تم تحديث موعد المحاضرة' : 'تمت إضافة المحاضرة إلى الجدول', 'success');
              invalidate();
            }}
          />
        )}
      </Modal>

      <AutoFreeSlotsModal
        open={autoModalOpen}
        onOpenChange={setAutoModalOpen}
        classSchedules={schedules}
        existingAvailability={existingAvailability}
        onApplied={() => onSwitchToAvailability?.()}
      />

      <ConfirmModal
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="تأكيد حذف المحاضرة"
        description={
          deleting ? (
            <span>
              هل أنت متأكد من حذف{' '}
              <strong>{deleting.courses?.title || 'هذه المحاضرة'}</strong> يوم{' '}
              <strong>
                {DAYS_OF_WEEK.find((d) => d.key === deleting.day_of_week)?.label} (
                <span className="bidi-plaintext" dir="ltr">
                  {formatTimeDisplay(deleting.start_time)} - {formatTimeDisplay(deleting.end_time)}
                </span>
                )
              </strong>
              ؟
            </span>
          ) : null
        }
        confirmLabel="تأكيد الحذف"
        loading={deleteMut.isPending}
        error={deleteError}
        onConfirm={() => deleting && deleteMut.mutate(deleting.id)}
      />
    </div>
  );
}
