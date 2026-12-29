import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Clock, CalendarClock, Plus, Edit3, Trash2, AlertTriangle, Check } from 'lucide-react';
import {
  DAYS_OF_WEEK,
  fetchAvailability,
  createAvailabilitySlot,
  updateAvailabilitySlot,
  deleteAvailabilitySlot,
  formatTimeDisplay,
  calculateSlotDurationMinutes,
  calculateTotalWeeklyHours,
  hasSlotOverlap,
} from '../api/availability.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { queryKeys } from '../lib/queryClient.js';
import { Card } from '../components/ui/Card.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmModal } from '../components/ui/ConfirmModal.jsx';
import { PageSkeleton } from '../components/ui/Skeleton.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { ClassTimetableTab } from '../features/timetable/ClassTimetableTab.jsx';
import { cn } from '../utils/cn.js';

export default function AvailabilityPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'classes' ? 'classes' : 'availability';

  const setActiveTab = (tab) => {
    if (tab === 'classes') setSearchParams({ tab: 'classes' }, { replace: true });
    else setSearchParams({}, { replace: true });
  };

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [dayOfWeek, setDayOfWeek] = useState('sunday');
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('20:00');
  const [formError, setFormError] = useState('');

  const [deleting, setDeleting] = useState(null);
  const [deleteError, setDeleteError] = useState('');

  const { data: slots = [], isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.availability(user?.id),
    queryFn: async () => {
      const res = await fetchAvailability(user?.id);
      if (res.error) throw res.error;
      return res.slots;
    },
    enabled: Boolean(user?.id),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: queryKeys.availability(user?.id) });
    qc.invalidateQueries({ queryKey: queryKeys.dashboard(user?.id) });
    qc.invalidateQueries({ queryKey: ['planner', user?.id] });
  };

  const saveMut = useMutation({
    mutationFn: (payload) =>
      editing
        ? updateAvailabilitySlot(editing.id, payload, user?.id)
        : createAvailabilitySlot(payload, user?.id),
    onSuccess: (res) => {
      if (res.error) {
        setFormError(res.error.message || 'فشل حفظ فترة التفرغ');
        return;
      }
      setModalOpen(false);
      showToast(editing ? 'تم تحديث فترة التفرغ' : 'تمت إضافة فترة التفرغ', 'success');
      invalidate();
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id) => deleteAvailabilitySlot(id),
    onSuccess: (res) => {
      if (res.error) {
        setDeleteError(res.error.message || 'فشل حذف الفترة');
        return;
      }
      setDeleting(null);
      showToast('تم حذف فترة التفرغ', 'info');
      invalidate();
    },
  });

  function openAdd(day = 'sunday') {
    setEditing(null);
    setDayOfWeek(day);
    setStartTime('18:00');
    setEndTime('20:00');
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(slot) {
    setEditing(slot);
    setDayOfWeek(slot.day_of_week);
    setStartTime(formatTimeDisplay(slot.start_time));
    setEndTime(formatTimeDisplay(slot.end_time));
    setFormError('');
    setModalOpen(true);
  }

  const durationMins = calculateSlotDurationMinutes(startTime, endTime);
  const currentDaySlots = slots.filter((s) => s.day_of_week === dayOfWeek);
  const isOverlapping =
    durationMins > 0 && hasSlotOverlap(startTime, endTime, currentDaySlots, editing?.id || null);

  if (isLoading) return <PageSkeleton cards={4} />;
  if (error) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <ErrorState title="تعذر تحميل أوقات التفرغ" message={error.message} onRetry={refetch} />
      </div>
    );
  }

  const stats = calculateTotalWeeklyHours(slots);

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-fg">
            {activeTab === 'classes' ? (
              <CalendarClock size={25} className="text-amber" />
            ) : (
              <Clock size={25} className="text-amber" />
            )}
            <span>{activeTab === 'classes' ? 'جدول المحاضرات الثابت' : 'أوقات التفرغ الأسبوعية'}</span>
          </h1>
          <p className="mt-1 text-sm text-fg-secondary">
            {activeTab === 'classes'
              ? 'أضف محاضراتك الأسبوعية الثابتة لاستبعادها تلقائياً من المخطط واستنتاج فترات تفرغك.'
              : 'حدد فترات الساعات المتاحة لمذاكرتك خلال الأسبوع ليوزّع المحرك خطتك بدون أي تعارض.'}
          </p>
        </div>

        {activeTab === 'availability' && (
          <Button onClick={() => openAdd('sunday')}>
            <Plus size={16} />
            <span>إضافة فترة تفرغ</span>
          </Button>
        )}
      </header>

      <div className="flex flex-wrap gap-1 border-b border-line" role="tablist">
        {[
          { key: 'availability', label: 'أوقات التفرغ للمذاكرة', icon: Clock },
          { key: 'classes', label: 'جدول المحاضرات الثابت', icon: CalendarClock },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            onClick={() => setActiveTab(key)}
            className={cn(
              'inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer',
              activeTab === key
                ? 'border-amber text-amber'
                : 'border-transparent text-fg-secondary hover:text-fg'
            )}
          >
            <Icon size={16} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {activeTab === 'classes' ? (
        <ClassTimetableTab
          existingAvailability={slots}
          onSwitchToAvailability={() => setActiveTab('availability')}
        />
      ) : (
        <>
          <Card className="flex flex-wrap items-center justify-between gap-4 p-5 border-line-amber bg-amber-soft/30">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-soft text-amber">
            <Clock size={22} />
          </div>
          <div>
            <span className="block text-xs font-semibold text-fg-secondary">ساعات التفرغ الأسبوعية</span>
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-2xl font-extrabold text-fg">{stats.formattedText}</span>
              <span className="text-xs text-fg-tertiary tabular-nums">
                ({stats.totalHoursDecimal} ساعة / أسبوع)
              </span>
            </div>
          </div>
        </div>
        <Badge variant="neutral">الفترات المسجلة: {slots.length}</Badge>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {DAYS_OF_WEEK.map((day) => {
          const daySlots = slots.filter((s) => s.day_of_week === day.key);
          const dayTotalMins = daySlots.reduce(
            (sum, s) => sum + calculateSlotDurationMinutes(s.start_time, s.end_time),
            0
          );

          return (
            <Card key={day.key} className="flex flex-col gap-3 p-3.5">
              <div className="flex items-center justify-between border-b border-line-subtle pb-2.5">
                <div className="space-y-1">
                  <strong className="block text-sm font-bold text-fg">{day.label}</strong>
                  <Badge variant={dayTotalMins > 0 ? 'amber' : 'neutral'} className="tabular-nums">
                    {dayTotalMins > 0 ? `${(dayTotalMins / 60).toFixed(1)} س` : 'فارغ'}
                  </Badge>
                </div>
                <Button
                  variant="icon"
                  aria-label={`إضافة فترة ليوم ${day.label}`}
                  onClick={() => openAdd(day.key)}
                  className="border border-line bg-elevated"
                >
                  <Plus size={14} />
                </Button>
              </div>

              <div className="flex min-h-20 flex-col gap-2">
                {daySlots.length === 0 ? (
                  <p className="py-5 text-center text-xs text-fg-tertiary">لا توجد فترات</p>
                ) : (
                  daySlots.map((slot) => {
                    const startStr = formatTimeDisplay(slot.start_time);
                    const endStr = formatTimeDisplay(slot.end_time);
                    const durHrs = (calculateSlotDurationMinutes(slot.start_time, slot.end_time) / 60).toFixed(1);

                    return (
                      <div
                        key={slot.id}
                        className="rounded-xl border border-line bg-elevated/60 p-2.5 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[11px] font-bold text-fg bidi-plaintext" dir="ltr">
                            {startStr} - {endStr}
                          </span>
                          <Badge variant="emerald" className="text-[10px] px-1.5 py-0 tabular-nums">
                            {durHrs} س
                          </Badge>
                        </div>
                        <div className="flex justify-end gap-1 border-t border-line-subtle pt-1.5">
                          <Button
                            variant="icon"
                            className="h-6 w-6"
                            aria-label="تعديل الفترة"
                            onClick={() => openEdit(slot)}
                          >
                            <Edit3 size={12} />
                          </Button>
                          <Button
                            variant="icon"
                            className="h-6 w-6 text-danger hover:bg-danger-soft"
                            aria-label="حذف الفترة"
                            onClick={() => {
                              setDeleteError('');
                              setDeleting(slot);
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
        </>
      )}

      {/* Add / Edit Slot Modal */}
      <Modal
        open={modalOpen}
        onOpenChange={setModalOpen}
        maxWidth="max-w-md"
        title={editing ? 'تعديل فترة التفرغ' : 'إضافة فترة تفرغ جديدة'}
        description="حدد اليوم ووقت البدء والانتهاء المتاحين للمذاكرة الأسبوعية."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (durationMins <= 0) {
              setFormError('وقت النهاية يجب أن يكون بعد وقت البداية.');
              return;
            }
            if (isOverlapping) {
              setFormError('تتعارض هذه الفترة مع فترة تفرغ أخرى مسجلة في نفس اليوم.');
              return;
            }
            setFormError('');
            saveMut.mutate({ dayOfWeek, startTime, endTime });
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label htmlFor="avail-day" className="block text-xs font-semibold text-fg">
              يوم الأسبوع *
            </label>
            <select
              id="avail-day"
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

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="avail-start" className="block text-xs font-semibold text-fg">
                من الساعة *
              </label>
              <input
                id="avail-start"
                type="time"
                dir="ltr"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                required
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg bidi-plaintext"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="avail-end" className="block text-xs font-semibold text-fg">
                إلى الساعة *
              </label>
              <input
                id="avail-end"
                type="time"
                dir="ltr"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                required
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg bidi-plaintext"
              />
            </div>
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
                توجد فترة تفرغ متداخلة في نفس اليوم.
              </span>
            ) : (
              <span className="text-fg-secondary">
                المدة المحتسبة:{' '}
                <strong className="text-amber font-bold tabular-nums">
                  {Math.floor(durationMins / 60)} ساعة
                  {durationMins % 60 > 0 ? ` و ${durationMins % 60} دقيقة` : ''}
                </strong>
              </span>
            )}
          </div>

          {formError && <p className="text-xs text-danger">{formError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" loading={saveMut.isPending} disabled={durationMins <= 0 || isOverlapping}>
              {editing ? <Check size={15} /> : <Plus size={15} />}
              <span>{editing ? 'حفظ التعديلات' : 'إضافة الفترة'}</span>
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="تأكيد حذف فترة التفرغ"
        description={
          deleting ? (
            <span>
              هل أنت متأكد من حذف فترة يوم{' '}
              <strong>
                {DAYS_OF_WEEK.find((d) => d.key === deleting.day_of_week)?.label || deleting.day_of_week} (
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
