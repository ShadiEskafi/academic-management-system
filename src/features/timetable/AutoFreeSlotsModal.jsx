import { useState, useMemo } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Wand2, Clock, Check, AlertTriangle } from 'lucide-react';
import {
  DAYS_OF_WEEK,
  replaceAvailabilitySlots,
  appendAvailabilitySlots,
  formatTimeDisplay,
} from '../../api/availability.js';
import {
  computeFreeSlotsFromClasses,
  filterNonOverlappingFreeSlots,
} from '../../utils/timetable.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { queryKeys } from '../../lib/queryClient.js';
import { Modal } from '../../components/ui/Modal.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { cn } from '../../utils/cn.js';

function AutoFreeSlotsForm({ classSchedules, existingAvailability, onClose, onApplied }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const qc = useQueryClient();

  const [dayStart, setDayStart] = useState('08:00');
  const [dayEnd, setDayEnd] = useState('22:00');
  const [bufferMinutes, setBufferMinutes] = useState(15);
  const [minFreeMinutes, setMinFreeMinutes] = useState(45);
  const [activeDays, setActiveDays] = useState(() =>
    DAYS_OF_WEEK.filter((d) => d.key !== 'friday').map((d) => d.key)
  );
  const [mode, setMode] = useState('replace'); // 'replace' | 'append'
  const [errorMsg, setErrorMsg] = useState('');

  const preview = useMemo(
    () =>
      computeFreeSlotsFromClasses(classSchedules, {
        dayStart,
        dayEnd,
        bufferMinutes,
        minFreeMinutes,
        activeDays,
      }),
    [classSchedules, dayStart, dayEnd, bufferMinutes, minFreeMinutes, activeDays]
  );

  const effectiveSlots = useMemo(
    () =>
      mode === 'append'
        ? filterNonOverlappingFreeSlots(preview.slots, existingAvailability)
        : preview.slots,
    [mode, preview.slots, existingAvailability]
  );

  const effectiveHours = useMemo(() => {
    const mins = effectiveSlots.reduce((sum, s) => sum + (s.durationMinutes || 0), 0);
    return (mins / 60).toFixed(1);
  }, [effectiveSlots]);

  function toggleDay(dayKey) {
    setActiveDays((prev) =>
      prev.includes(dayKey) ? prev.filter((k) => k !== dayKey) : [...prev, dayKey]
    );
  }

  const applyMut = useMutation({
    mutationFn: () =>
      mode === 'replace'
        ? replaceAvailabilitySlots(effectiveSlots, user?.id)
        : appendAvailabilitySlots(effectiveSlots, user?.id),
    onSuccess: (res) => {
      if (res.error) {
        setErrorMsg(res.error.message || 'تعذر حفظ أوقات التفرغ المستنتجة.');
        return;
      }
      qc.invalidateQueries({ queryKey: queryKeys.availability(user?.id) });
      qc.invalidateQueries({ queryKey: queryKeys.dashboard(user?.id) });
      qc.invalidateQueries({ queryKey: ['planner', user?.id] });
      showToast(
        res.savedCount > 0
          ? `تم حفظ ${res.savedCount} فترة تفرغ (${effectiveHours} ساعة أسبوعياً)`
          : 'لا توجد فترات جديدة غير متعارضة لإضافتها',
        res.savedCount > 0 ? 'success' : 'info'
      );
      onApplied?.();
      onClose();
    },
  });

  const dayLabelByKey = useMemo(
    () => Object.fromEntries(DAYS_OF_WEEK.map((d) => [d.key, d.label])),
    []
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="auto-day-start" className="block text-xs font-semibold text-fg">
            بداية يوم الدراسة
          </label>
          <input
            id="auto-day-start"
            type="time"
            dir="ltr"
            value={dayStart}
            onChange={(e) => setDayStart(e.target.value)}
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg bidi-plaintext"
          />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="auto-day-end" className="block text-xs font-semibold text-fg">
            نهاية يوم الدراسة
          </label>
          <input
            id="auto-day-end"
            type="time"
            dir="ltr"
            value={dayEnd}
            onChange={(e) => setDayEnd(e.target.value)}
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg bidi-plaintext"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <label htmlFor="auto-buffer" className="block text-xs font-semibold text-fg">
            هامش راحة/مواصلات
          </label>
          <select
            id="auto-buffer"
            value={bufferMinutes}
            onChange={(e) => setBufferMinutes(Number(e.target.value))}
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg"
          >
            <option value={0}>بدون هامش (0 د)</option>
            <option value={15}>15 دقيقة قبل وبعد</option>
            <option value={30}>30 دقيقة قبل وبعد</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="auto-mingap" className="block text-xs font-semibold text-fg">
            أقل فترة تفرغ مقبولة
          </label>
          <select
            id="auto-mingap"
            value={minFreeMinutes}
            onChange={(e) => setMinFreeMinutes(Number(e.target.value))}
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg"
          >
            <option value={45}>45 دقيقة على الأقل</option>
            <option value={60}>60 دقيقة على الأقل</option>
            <option value={90}>90 دقيقة على الأقل</option>
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-xs font-semibold text-fg">الأيام النشطة للدراسة</span>
        <div className="flex flex-wrap gap-1.5">
          {DAYS_OF_WEEK.map((d) => {
            const active = activeDays.includes(d.key);
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => toggleDay(d.key)}
                className={cn(
                  'rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                  active
                    ? 'border-amber bg-amber-soft text-amber'
                    : 'border-line bg-canvas text-fg-secondary hover:text-fg'
                )}
              >
                {d.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-canvas p-1">
        <button
          type="button"
          onClick={() => setMode('replace')}
          className={cn(
            'rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer',
            mode === 'replace' ? 'bg-elevated text-amber' : 'text-fg-secondary hover:text-fg'
          )}
        >
          استبدال التفرغ الحالي
        </button>
        <button
          type="button"
          onClick={() => setMode('append')}
          className={cn(
            'rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer',
            mode === 'append' ? 'bg-elevated text-amber' : 'text-fg-secondary hover:text-fg'
          )}
        >
          إضافة غير المتعارض فقط
        </button>
      </div>

      {/* Live Preview */}
      <div className="rounded-xl border border-line bg-elevated/50 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-fg">
            <Clock size={14} className="text-amber" />
            <span>معاينة الفترات المستنتجة</span>
          </span>
          <div className="flex items-center gap-1.5">
            <Badge variant="amber" className="tabular-nums">
              {effectiveSlots.length} فترة
            </Badge>
            <Badge variant="emerald" className="tabular-nums">
              {effectiveHours} ساعة / أسبوع
            </Badge>
          </div>
        </div>

        {activeDays.length === 0 ? (
          <p className="text-xs text-fg-tertiary">اختر يوماً واحداً على الأقل لاحتساب الفترات.</p>
        ) : effectiveSlots.length === 0 ? (
          <div className="flex items-center gap-1.5 text-xs text-amber">
            <AlertTriangle size={14} />
            <span>لا توجد فجوات حرة مطابقة للإعدادات الحالية.</span>
          </div>
        ) : (
          <div className="max-h-44 overflow-y-auto space-y-1 pe-1">
            {effectiveSlots.map((slot, idx) => (
              <div
                key={`${slot.day_of_week}-${slot.start_time}-${idx}`}
                className="flex items-center justify-between rounded-lg border border-line-subtle bg-surface px-2.5 py-1.5 text-xs"
              >
                <span className="font-semibold text-fg">{dayLabelByKey[slot.day_of_week]}</span>
                <span className="font-mono text-fg-secondary bidi-plaintext" dir="ltr">
                  {formatTimeDisplay(slot.start_time)} - {formatTimeDisplay(slot.end_time)}
                </span>
                <span className="text-emerald font-bold tabular-nums">
                  {(slot.durationMinutes / 60).toFixed(1)} س
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {errorMsg && <p className="text-xs text-danger">{errorMsg}</p>}

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose} disabled={applyMut.isPending}>
          إلغاء
        </Button>
        <Button
          onClick={() => applyMut.mutate()}
          loading={applyMut.isPending}
          disabled={effectiveSlots.length === 0}
        >
          {applyMut.isPending ? <Wand2 size={15} /> : <Check size={15} />}
          <span>تطبيق وحفظ أوقات التفرغ</span>
        </Button>
      </div>
    </div>
  );
}

export function AutoFreeSlotsModal({
  open,
  onOpenChange,
  classSchedules = [],
  existingAvailability = [],
  onApplied,
}) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      maxWidth="max-w-lg"
      title="استنتاج أوقات التفرغ تلقائياً"
      description="يطرح المحرك ساعات محاضراتك الثابتة مع هامش الراحة من يومك ليولّد فترات مذاكرة جاهزة."
    >
      {open && (
        <AutoFreeSlotsForm
          key={`${classSchedules.length}-${existingAvailability.length}`}
          classSchedules={classSchedules}
          existingAvailability={existingAvailability}
          onClose={() => onOpenChange(false)}
          onApplied={onApplied}
        />
      )}
    </Modal>
  );
}
