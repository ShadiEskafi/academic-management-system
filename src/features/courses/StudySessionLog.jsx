import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Play, Clock, Calendar, Edit3, Trash2, Check } from 'lucide-react';
import {
  fetchCourseSessionsHistory,
  updateStudySession,
  deleteStudySession,
} from '../../api/studySessions.js';
import { queryKeys } from '../../lib/queryClient.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmModal } from '../../components/ui/ConfirmModal.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';

const OUTCOME_META = {
  completed: { label: 'مكتمل بالكامل', variant: 'emerald' },
  partially_completed: { label: 'إنجاز جزئي / للمتابعة', variant: 'info' },
  studied_something_else: { label: 'دراسة شيء آخر', variant: 'amber' },
};

function formatDuration(seconds) {
  if (!seconds || seconds <= 0) return 'أقل من دقيقة';
  if (seconds < 60) return `${seconds} ثانية`;
  const mins = Math.floor(seconds / 60);
  const secs = String(seconds % 60).padStart(2, '0');
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = String(mins % 60).padStart(2, '0');
    return `${hrs}:${remMins}:${secs} ساعة`;
  }
  return `${mins}:${secs} دقيقة`;
}

export function StudySessionLog({ courseId, topics = [], onChange }) {
  const { showToast } = useToast();
  const qc = useQueryClient();

  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({
    topicId: '',
    topicTitle: '',
    outcome: 'completed',
    minutes: 0,
    seconds: 0,
    notes: '',
  });
  const [deleting, setDeleting] = useState(null);

  const { data: sessions = [], isLoading } = useQuery({
    queryKey: queryKeys.sessionsHistory(courseId),
    queryFn: async () => {
      const res = await fetchCourseSessionsHistory(courseId);
      if (res.error) throw res.error;
      return res.sessions;
    },
    enabled: Boolean(courseId),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: queryKeys.sessionsHistory(courseId) });
    qc.invalidateQueries({ queryKey: queryKeys.courseDetail(courseId) });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
    onChange?.();
  };

  const updateMut = useMutation({
    mutationFn: ({ id, payload }) => updateStudySession(id, payload),
    onSuccess: (res) => {
      if (res.error) {
        showToast('تعذر حفظ التعديلات', 'error');
        return;
      }
      setEditing(null);
      showToast('تم تحديث بيانات الجلسة', 'success');
      refresh();
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id) => deleteStudySession(id),
    onSuccess: (res) => {
      if (res.error) {
        showToast('تعذر حذف الجلسة', 'error');
        return;
      }
      setDeleting(null);
      showToast('تم حذف الجلسة وتحديث الإحصائيات', 'info');
      refresh();
    },
  });

  function openEdit(s) {
    setEditing(s);
    setEditForm({
      topicId: s.topicId || '',
      topicTitle: s.topicTitle || 'موضوع عام',
      outcome: s.outcome || 'completed',
      minutes: Math.floor((s.durationSeconds || 0) / 60),
      seconds: (s.durationSeconds || 0) % 60,
      notes: s.notes || '',
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-fg">سجل جلسات المذاكرة</h3>
          <p className="text-xs text-fg-secondary">أرشيف الجلسات المنجزة والملاحظات والوقت الفعلي.</p>
        </div>
        <Badge variant="neutral" className="tabular-nums">
          {sessions.length} جلسات مسجلة
        </Badge>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={<Play size={28} />}
          title="لا توجد جلسات مذاكرة مكتملة بعد"
          description="ابدأ أول جلسة دراسة من الزر العلوي لتسجيل وقتك وإنجازك هنا."
        />
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => {
            const out = OUTCOME_META[s.outcome] || OUTCOME_META.completed;
            const dateStr = new Date(s.scheduledEnd || s.scheduledStart).toLocaleDateString('ar-EG', {
              weekday: 'short',
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <Card key={s.id} className="p-4 space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-sm font-bold text-fg">{s.topicTitle}</strong>
                    <Badge variant={out.variant}>{out.label}</Badge>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Badge variant="neutral" className="font-mono tabular-nums">
                      <Clock size={12} />
                      <span>{formatDuration(s.durationSeconds)}</span>
                    </Badge>
                    <Button variant="icon" aria-label="تعديل الجلسة" onClick={() => openEdit(s)}>
                      <Edit3 size={14} />
                    </Button>
                    <Button
                      variant="icon"
                      aria-label="حذف الجلسة"
                      className="text-danger hover:bg-danger-soft"
                      onClick={() => setDeleting(s)}
                    >
                      <Trash2 size={14} />
                    </Button>
                  </div>
                </div>

                <div className="inline-flex items-center gap-1.5 text-xs text-fg-tertiary">
                  <Calendar size={12} />
                  <span>{dateStr}</span>
                </div>

                {s.notes ? (
                  <div className="rounded-xl border-s-2 border-amber bg-elevated/60 px-3 py-2 text-xs text-fg leading-relaxed">
                    {s.notes}
                  </div>
                ) : (
                  <p className="text-xs italic text-fg-tertiary">لا توجد ملاحظات مدونة لهذه الجلسة.</p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
        maxWidth="max-w-md"
        title="تعديل تفاصيل جلسة المذاكرة"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const chosenTopic = topics.find((t) => String(t.id) === String(editForm.topicId));
            updateMut.mutate({
              id: editing.id,
              payload: {
                topicId: editForm.topicId || editing.topicId,
                topicTitle: chosenTopic?.title || editForm.topicTitle,
                outcome: editForm.outcome,
                durationSeconds: (Number(editForm.minutes) || 0) * 60 + (Number(editForm.seconds) || 0),
                notes: editForm.notes.trim(),
              },
            });
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg">الموضوع المدروس</label>
            <select
              value={editForm.topicId}
              onChange={(e) => setEditForm((f) => ({ ...f, topicId: e.target.value }))}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg"
            >
              <option value="">{editForm.topicTitle}</option>
              {topics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg">نتيجة الجلسة</label>
            <select
              value={editForm.outcome}
              onChange={(e) => setEditForm((f) => ({ ...f, outcome: e.target.value }))}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg"
            >
              <option value="completed">مكتمل بالكامل</option>
              <option value="partially_completed">إنجاز جزئي / للمتابعة</option>
              <option value="studied_something_else">دراسة شيء آخر</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg">الدقائق</label>
              <input
                type="number"
                min={0}
                dir="ltr"
                value={editForm.minutes}
                onChange={(e) => setEditForm((f) => ({ ...f, minutes: e.target.value }))}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg bidi-plaintext"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg">الثواني</label>
              <input
                type="number"
                min={0}
                max={59}
                dir="ltr"
                value={editForm.seconds}
                onChange={(e) => setEditForm((f) => ({ ...f, seconds: e.target.value }))}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg bidi-plaintext"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg">الملاحظات والملخص</label>
            <textarea
              rows={3}
              value={editForm.notes}
              onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-fg"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>
              إلغاء
            </Button>
            <Button type="submit" loading={updateMut.isPending}>
              <Check size={15} />
              <span>حفظ التعديلات</span>
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="تأكيد حذف الجلسة"
        description="سيتم خصم وقت هذه الجلسة من إجمالي ساعات المذاكرة. هل أنت متأكد؟"
        confirmLabel="حذف الجلسة"
        loading={deleteMut.isPending}
        onConfirm={() => deleting && deleteMut.mutate(deleting.id)}
      />
    </div>
  );
}
