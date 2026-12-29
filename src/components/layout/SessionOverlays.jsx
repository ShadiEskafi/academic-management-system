import { useState, useEffect } from 'react';
import { Check, Trash2, AlertTriangle, Clock } from 'lucide-react';
import { useStudySession } from '../../context/StudySessionContext.jsx';
import { formatTimerSeconds } from '../../utils/formatTime.js';
import { Modal } from '../ui/Modal.jsx';
import { Button } from '../ui/Button.jsx';
import { cn } from '../../utils/cn.js';

export function FloatingSessionBar() {
  const { activeSession, requestFinishSession, cancelActiveSession } = useStudySession();
  const [displayTime, setDisplayTime] = useState('00:00');

  useEffect(() => {
    if (!activeSession) return;

    const startMs = new Date(activeSession.scheduled_start).getTime();
    const endMs = activeSession.scheduled_end ? new Date(activeSession.scheduled_end).getTime() : null;
    const hasTarget = Boolean(endMs);
    let firedTimeUp = false;

    const tick = () => {
      const now = Date.now();
      if (hasTarget) {
        const remaining = Math.max(0, Math.floor((endMs - now) / 1000));
        setDisplayTime(formatTimerSeconds(remaining));
        if (remaining <= 0 && !firedTimeUp) {
          firedTimeUp = true;
          requestFinishSession({ isTimeUp: true });
        }
      } else {
        setDisplayTime(formatTimerSeconds(Math.floor((now - startMs) / 1000)));
      }
    };

    tick();
    const id = setInterval(tick, 1000);
    const onVis = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [activeSession, requestFinishSession]);

  if (!activeSession) return null;

  const hasTarget = Boolean(activeSession.scheduled_end);
  const title = activeSession.course_title
    ? `${activeSession.topic_title} — (${activeSession.course_title})`
    : activeSession.topic_title || 'جلسة مذاكرة نشطة';

  return (
    <div
      role="region"
      aria-label="جلسة مذاكرة نشطة"
      className="fixed bottom-16 left-1/2 z-40 flex w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-line-amber bg-surface/95 px-4 py-2.5 shadow-[var(--shadow-elevated)] backdrop-blur-md md:bottom-5"
    >
      <div className="flex min-w-0 items-center gap-3">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-coral mihwar-live-dot" aria-hidden="true" />
        <div className="min-w-0">
          <span className="block text-[10px] font-semibold uppercase tracking-wide text-amber">
            {hasTarget ? 'مؤقت تنازلي للهدف' : 'جلسة مذاكرة نشطة'}
          </span>
          <span className="block truncate text-sm font-semibold text-fg">{title}</span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span
          className="font-mono text-base font-bold text-fg tabular-nums bidi-plaintext sm:text-lg"
          dir="ltr"
        >
          {displayTime}
        </span>
        <Button size="sm" variant="primary" onClick={() => requestFinishSession({ isTimeUp: false })}>
          <Check size={14} />
          <span>إنهاء</span>
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={cancelActiveSession}
          title="إلغاء الجلسة دون حفظ"
          className="text-fg-secondary hover:text-danger"
        >
          إلغاء
        </Button>
      </div>
    </div>
  );
}

export function StaleSessionModal() {
  const { staleSession, resolveStaleAsComplete, discardStaleSession } = useStudySession();

  if (!staleSession) return null;

  const startTimeFormatted = new Date(staleSession.scheduled_start).toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <Modal
      open={Boolean(staleSession)}
      onOpenChange={() => {}}
      hideCloseButton
      maxWidth="max-w-md"
      title="جلسة مذاكرة سابقة غير مكتملة"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-xl border border-line-amber bg-amber-soft p-3 text-xs text-amber leading-relaxed">
          <AlertTriangle size={18} className="mt-0.5 shrink-0" />
          <div>
            عثر النظام على جلسة بدأت الساعة <strong className="tabular-nums">{startTimeFormatted}</strong> للموضوع:{' '}
            <strong>{staleSession.topic_title}</strong> ولم يتم إغلاقها.
          </div>
        </div>

        <p className="text-sm text-fg-secondary leading-relaxed">
          سيُحتسب الوقت بناءً على المدة المستهدفة فقط دون إضافة ساعات وهمية. اختر كيف تود تسوية هذه الجلسة:
        </p>

        <div className="flex flex-col gap-2">
          <Button variant="primary" className="w-full" onClick={resolveStaleAsComplete}>
            <Check size={16} />
            <span>توثيق الإنجاز وحفظ الملاحظات</span>
          </Button>
          <Button variant="danger" className="w-full" onClick={discardStaleSession}>
            <Trash2 size={16} />
            <span>إلغاء الجلسة وتجاهلها</span>
          </Button>
        </div>
      </div>
    </Modal>
  );
}

const OUTCOME_OPTIONS = [
  {
    value: 'completed',
    title: 'مكتمل بالكامل',
    desc: 'أنجزت المطلوب بالكامل ويمكن الانتقال لما بعده.',
  },
  {
    value: 'in_progress',
    title: 'قيد الدراسة والمتابعة',
    desc: 'أحرزت تقدماً جيداً ولكنه يتطلب جلسة أخرى.',
  },
  {
    value: 'needs_review',
    title: 'بحاجة إلى مراجعة',
    desc: 'تمت دراسته لكنه بحاجة إلى حل تمارين ومراجعة.',
  },
];

function QuickUpdateForm({ hasTopicId, submitCompletion, dismissCompletionModal }) {
  const [topicStatus, setTopicStatus] = useState('completed');
  const [checkpointLabel, setCheckpointLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setErrorMsg('');
    const { error } = await submitCompletion({
      topicStatus,
      notes: notes.trim() || null,
      checkpointLabel: checkpointLabel.trim() || undefined,
    });
    setSaving(false);
    if (error) {
      setErrorMsg(error.message || 'فشل حفظ الجلسة.');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <span className="block text-xs font-semibold text-fg">ما هي حالة الموضوع الأكاديمي الآن؟</span>
        <div className="space-y-2">
          {OUTCOME_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className={cn(
                'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
                topicStatus === opt.value
                  ? 'border-amber bg-amber-soft/50'
                  : 'border-line bg-elevated/40 hover:border-line-strong'
              )}
            >
              <input
                type="radio"
                name="topicStatus"
                value={opt.value}
                checked={topicStatus === opt.value}
                onChange={(e) => setTopicStatus(e.target.value)}
                className="mt-1 accent-[var(--brand-amber)]"
              />
              <div>
                <div className="text-sm font-bold text-fg">{opt.title}</div>
                <div className="text-xs text-fg-secondary">{opt.desc}</div>
              </div>
            </label>
          ))}
        </div>
      </div>

      {hasTopicId && (
        <div className="space-y-1.5">
          <label htmlFor="quick-checkpoint" className="block text-xs font-semibold text-fg">
            نقطة التوقف الدقيقة (اختياري)
          </label>
          <input
            id="quick-checkpoint"
            type="text"
            maxLength={140}
            value={checkpointLabel}
            onChange={(e) => setCheckpointLabel(e.target.value)}
            placeholder="مثال: شريحة 42 أو الدقيقة 25:00"
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
          />
        </div>
      )}

      <div className="space-y-1.5">
        <label htmlFor="quick-notes" className="block text-xs font-semibold text-fg">
          ملاحظات الجلسة (اختياري)
        </label>
        <textarea
          id="quick-notes"
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="أين توقفت؟ ما هي النقاط الغامضة؟"
          className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
        />
      </div>

      {errorMsg && (
        <p className="rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">{errorMsg}</p>
      )}

      <div className="flex items-center justify-end gap-2">
        <Button variant="secondary" onClick={dismissCompletionModal} disabled={saving}>
          إلغاء
        </Button>
        <Button type="submit" loading={saving}>
          {saving ? <Clock size={15} /> : <Check size={15} />}
          <span>{saving ? 'جاري الحفظ...' : 'حفظ وتحديث الإنجاز'}</span>
        </Button>
      </div>
    </form>
  );
}

export function QuickUpdateModal() {
  const { pendingCompletion, submitCompletion, dismissCompletionModal } = useStudySession();

  if (!pendingCompletion) return null;

  return (
    <Modal
      open={Boolean(pendingCompletion)}
      onOpenChange={(open) => {
        if (!open) dismissCompletionModal();
      }}
      maxWidth="max-w-md"
      title={pendingCompletion.isTimeUp ? 'انتهى وقت الجلسة المحدد' : 'تسجيل إنجاز الجلسة'}
      description={`الموضوع: ${pendingCompletion.session.topic_title} — المدة: ${pendingCompletion.formattedDuration}`}
    >
      <QuickUpdateForm
        key={`${pendingCompletion.session.id}:${pendingCompletion.isTimeUp ? '1' : '0'}:${pendingCompletion.actualEndTime}`}
        hasTopicId={Boolean(pendingCompletion.session.topic_id)}
        submitCompletion={submitCompletion}
        dismissCompletionModal={dismissCompletionModal}
      />
    </Modal>
  );
}
