import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Edit3, Trash2, Calendar, Check, AlertTriangle, Download, CalendarPlus } from 'lucide-react';
import {
  fetchCourseAssessments,
  createAssignment,
  updateAssignment,
  deleteAssignment,
  createExam,
  updateExam,
  deleteExam,
} from '../../api/assessments.js';
import { queryKeys } from '../../lib/queryClient.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Card } from '../../components/ui/Card.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Modal } from '../../components/ui/Modal.jsx';
import { ConfirmModal } from '../../components/ui/ConfirmModal.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { Skeleton } from '../../components/ui/Skeleton.jsx';
import {
  buildAssessmentsIcs,
  buildGoogleCalendarUrl,
  downloadIcsFile,
} from '../../utils/calendarExport.js';
import { cn } from '../../utils/cn.js';

const TYPE_META = {
  homework: { label: 'واجب منزلي', variant: 'info' },
  assignment: { label: 'تكليف', variant: 'amber' },
  project: { label: 'مشروع', variant: 'emerald' },
  quiz: { label: 'كويز', variant: 'amber' },
  midterm: { label: 'امتحان نصفي', variant: 'amber' },
  final: { label: 'امتحان نهائي', variant: 'coral' },
  practical: { label: 'عملي', variant: 'neutral' },
};

export function AssessmentsTable({ courseId, courseTitle = '', onChange }) {
  const { showToast } = useToast();
  const qc = useQueryClient();

  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [assignModal, setAssignModal] = useState(null); // null | { mode: 'create' | 'edit', data? }
  const [assignForm, setAssignForm] = useState({
    title: '',
    type: 'assignment',
    dueDate: '',
    estimatedMinutes: '',
    priority: 'medium',
    status: 'pending',
  });
  const [assignErr, setAssignErr] = useState('');

  const [examModal, setExamModal] = useState(null);
  const [examForm, setExamForm] = useState({
    title: '',
    examType: 'midterm',
    examDate: '',
    weight: '',
    obtainedScore: '',
  });
  const [examErr, setExamErr] = useState('');

  const [deleting, setDeleting] = useState(null);

  const { data: assessments = [], isLoading } = useQuery({
    queryKey: queryKeys.assessments(courseId),
    queryFn: async () => {
      const res = await fetchCourseAssessments(courseId);
      if (res.error) throw res.error;
      return res.assessments;
    },
    enabled: Boolean(courseId),
  });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: queryKeys.assessments(courseId) });
    qc.invalidateQueries({ queryKey: queryKeys.courseDetail(courseId) });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
    qc.invalidateQueries({ queryKey: ['planner'] });
    onChange?.();
  };

  const saveAssignMut = useMutation({
    mutationFn: (payload) =>
      assignModal?.mode === 'edit'
        ? updateAssignment(assignModal.data.id, payload)
        : createAssignment({ courseId, ...payload }),
    onSuccess: (res) => {
      if (res.error) {
        setAssignErr(res.error.message || 'فشل حفظ الواجب');
        return;
      }
      setAssignModal(null);
      showToast(assignModal?.mode === 'edit' ? 'تم تحديث الواجب' : 'تمت إضافة الواجب', 'success');
      refresh();
    },
  });

  const saveExamMut = useMutation({
    mutationFn: (payload) =>
      examModal?.mode === 'edit'
        ? updateExam(examModal.data.id, payload)
        : createExam({ courseId, ...payload }),
    onSuccess: (res) => {
      if (res.error) {
        setExamErr(res.error.message || 'فشل حفظ الاختبار');
        return;
      }
      setExamModal(null);
      showToast(examModal?.mode === 'edit' ? 'تم تحديث الاختبار' : 'تمت إضافة الاختبار', 'success');
      refresh();
    },
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }) => updateAssignment(id, { status }),
    onSuccess: (res) => {
      if (res.error) showToast('تعذر تحديث حالة الواجب', 'error');
      else refresh();
    },
  });

  const deleteMut = useMutation({
    mutationFn: (item) =>
      item.category === 'assignment' ? deleteAssignment(item.id) : deleteExam(item.id),
    onSuccess: (res) => {
      if (res.error) {
        showToast('تعذر حذف السجل', 'error');
        return;
      }
      setDeleting(null);
      showToast('تم حذف السجل بنجاح', 'info');
      refresh();
    },
  });

  function openAssignCreate() {
    setAssignForm({
      title: '',
      type: 'assignment',
      dueDate: '',
      estimatedMinutes: '',
      priority: 'medium',
      status: 'pending',
    });
    setAssignErr('');
    setAssignModal({ mode: 'create' });
  }

  function openAssignEdit(raw) {
    setAssignForm({
      title: raw.title || '',
      type: raw.type || 'assignment',
      dueDate: raw.due_date || '',
      estimatedMinutes: raw.estimated_minutes ?? '',
      priority: raw.priority || 'medium',
      status: raw.status || 'pending',
    });
    setAssignErr('');
    setAssignModal({ mode: 'edit', data: raw });
  }

  function openExamCreate() {
    setExamForm({ title: '', examType: 'midterm', examDate: '', weight: '', obtainedScore: '' });
    setExamErr('');
    setExamModal({ mode: 'create' });
  }

  function openExamEdit(raw) {
    setExamForm({
      title: raw.title || '',
      examType: raw.exam_type || 'midterm',
      examDate: raw.exam_date || '',
      weight: raw.weight ?? '',
      obtainedScore: raw.obtained_score ?? '',
    });
    setExamErr('');
    setExamModal({ mode: 'edit', data: raw });
  }

  const totalExamWeight = assessments
    .filter((a) => a.category === 'exam')
    .reduce((sum, e) => sum + (Number(e.weight) || 0), 0);
  const weightExceeded = totalExamWeight > 100;

  const filtered = assessments.filter((item) => {
    if (catFilter === 'exams' && item.category !== 'exam') return false;
    if (catFilter === 'assignments' && item.category !== 'assignment') return false;
    if (statusFilter === 'pending' && item.status === 'completed') return false;
    if (statusFilter === 'completed' && item.status !== 'completed') return false;
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { key: 'all', label: 'الكل' },
            { key: 'exams', label: 'الاختبارات' },
            { key: 'assignments', label: 'الواجبات والمشاريع' },
          ].map((b) => (
            <button
              key={b.key}
              type="button"
              onClick={() => setCatFilter(b.key)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                catFilter === b.key
                  ? 'border-line-amber bg-amber-soft text-amber'
                  : 'border-line bg-surface text-fg-secondary hover:text-fg'
              )}
            >
              {b.label}
            </button>
          ))}

          <span className="mx-1 text-line-strong">|</span>

          {[
            { key: 'all', label: 'جميع الحالات' },
            { key: 'pending', label: 'قيد الانتظار' },
            { key: 'completed', label: 'المكتملة' },
          ].map((b) => (
            <button
              key={b.key}
              type="button"
              onClick={() => setStatusFilter(b.key)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                statusFilter === b.key
                  ? 'border-emerald/40 bg-emerald-soft text-emerald'
                  : 'border-line bg-surface text-fg-secondary hover:text-fg'
              )}
            >
              {b.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={!assessments.some((a) => Boolean(a.date))}
            onClick={() => {
              const ics = buildAssessmentsIcs(assessments, courseTitle);
              downloadIcsFile(`mihwar-assessments-${courseTitle || 'course'}.ics`, ics);
              showToast('تم تصدير مواعيد الاستحقاقات كملف .ics', 'success');
            }}
          >
            <Download size={14} />
            <span>تصدير .ics</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={openAssignCreate}>
            <Plus size={14} />
            <span>إضافة واجب / تكليف</span>
          </Button>
          <Button size="sm" onClick={openExamCreate}>
            <Plus size={14} />
            <span>إضافة اختبار</span>
          </Button>
        </div>
      </div>

      {/* Exam Weights Meter */}
      <Card className="p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-fg">
            <strong>مجموع أوزان الاختبارات:</strong>{' '}
            <span className="tabular-nums font-bold">{totalExamWeight}%</span> من 100%
          </span>
          <span
            className={cn(
              'inline-flex items-center gap-1 font-semibold',
              weightExceeded ? 'text-danger' : totalExamWeight === 100 ? 'text-emerald' : 'text-amber'
            )}
          >
            {weightExceeded ? (
              <>
                <AlertTriangle size={13} /> تجاوزت نسبة 100%
              </>
            ) : totalExamWeight === 100 ? (
              <>
                <Check size={13} /> التوزيع مكتمل تماماً
              </>
            ) : (
              `متبقي ${100 - totalExamWeight}% غير موزعة`
            )}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
          <div
            className={cn(
              'h-full rounded-full transition-all duration-300',
              weightExceeded ? 'bg-danger' : 'bg-gradient-to-l from-emerald to-amber'
            )}
            style={{ width: `${Math.min(100, totalExamWeight)}%` }}
          />
        </div>
      </Card>

      {isLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
          <Skeleton className="h-14" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Calendar size={28} />}
          title="لا توجد استحقاقات مطابقة للفلاتر"
          description="أضف واجباً، تكليفاً، أو موعد امتحان جديد لهذا المساق."
        />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[680px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-line bg-elevated/50 text-xs font-semibold text-fg-secondary">
                <th className="px-4 py-3 text-right">النوع</th>
                <th className="px-4 py-3 text-right">العنوان</th>
                <th className="px-4 py-3 text-right">الموعد</th>
                <th className="px-4 py-3 text-right">الوزن / المدة</th>
                <th className="px-4 py-3 text-right">الحالة</th>
                <th className="px-4 py-3 text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-subtle">
              {filtered.map((item) => {
                const tm = TYPE_META[item.type] || { label: item.type, variant: 'neutral' };
                let countdown = null;
                if (item.status === 'completed') {
                  countdown = (
                    <Badge variant="emerald">{item.category === 'exam' ? 'منتهي' : 'تم الإنجاز'}</Badge>
                  );
                } else if (item.diffDays !== null) {
                  if (item.diffDays < 0) countdown = <Badge variant="danger">متأخر</Badge>;
                  else if (item.diffDays === 0) countdown = <Badge variant="coral">اليوم</Badge>;
                  else if (item.diffDays === 1) countdown = <Badge variant="coral">غداً</Badge>;
                  else if (item.diffDays <= 3) countdown = <Badge variant="amber">متبقي {item.diffDays} أيام</Badge>;
                  else countdown = <Badge variant="neutral">متبقي {item.diffDays} يوماً</Badge>;
                }

                return (
                  <tr key={`${item.category}-${item.id}`} className="hover:bg-elevated/30">
                    <td className="px-4 py-3">
                      <Badge variant={tm.variant}>{tm.label}</Badge>
                    </td>
                    <td className="px-4 py-3 font-semibold text-fg">
                      <span>{item.title}</span>
                      {item.priority === 'high' && (
                        <Badge variant="coral" className="ms-2 text-[10px] px-1.5 py-0">
                          عاجل
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <span className="text-xs text-fg-secondary tabular-nums bidi-plaintext" dir="ltr">
                          {item.date || 'غير محدد'}
                        </span>
                        {countdown}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-fg-secondary tabular-nums">
                      <div className="flex flex-col items-start gap-1">
                        <span>
                          {item.category === 'exam'
                            ? item.weight != null
                              ? `${item.weight}%`
                              : '—'
                            : item.estimated_minutes
                            ? `${item.estimated_minutes} د`
                            : '—'}
                        </span>
                        {item.category === 'exam' &&
                          item.obtained_score !== null &&
                          item.obtained_score !== undefined && (
                            <Badge variant="emerald" className="text-[10px] px-1.5 py-0 tabular-nums">
                              الدرجة: {item.obtained_score}%
                            </Badge>
                          )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {item.category === 'assignment' ? (
                        <select
                          value={item.status}
                          onChange={(e) => statusMut.mutate({ id: item.id, status: e.target.value })}
                          className="rounded-lg border border-line bg-canvas px-2 py-1 text-xs text-fg focus:border-amber focus:outline-none cursor-pointer"
                        >
                          <option value="pending">قيد الانتظار</option>
                          <option value="in_progress">قيد الإنجاز</option>
                          <option value="completed">مكتمل</option>
                        </select>
                      ) : (
                        <Badge variant={item.status === 'completed' ? 'emerald' : 'amber'}>
                          {item.status === 'completed' ? 'منتهي' : 'قادم'}
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-center gap-1">
                        {item.date && (
                          <a
                            href={buildGoogleCalendarUrl({
                              title: `${item.category === 'exam' ? 'اختبار' : 'تسليم'}: ${item.title}${courseTitle ? ` (${courseTitle})` : ''}`,
                              startDate: item.date,
                              allDay: true,
                              details: `مساق ${courseTitle || 'دراسي'}${item.category === 'exam' && item.weight ? ` — الوزن: ${item.weight}%` : ''}`,
                            })}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="إضافة إلى تقويم Google"
                            aria-label="إضافة إلى تقويم Google"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-fg-secondary hover:bg-elevated hover:text-amber transition-colors"
                          >
                            <CalendarPlus size={14} />
                          </a>
                        )}
                        <Button
                          variant="icon"
                          aria-label="تعديل"
                          onClick={() =>
                            item.category === 'assignment'
                              ? openAssignEdit(item.raw)
                              : openExamEdit(item.raw)
                          }
                        >
                          <Edit3 size={14} />
                        </Button>
                        <Button
                          variant="icon"
                          aria-label="حذف"
                          className="text-danger hover:bg-danger-soft"
                          onClick={() => setDeleting(item)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {/* Assignment Modal */}
      <Modal
        open={Boolean(assignModal)}
        onOpenChange={(open) => !open && setAssignModal(null)}
        maxWidth="max-w-md"
        title={assignModal?.mode === 'edit' ? 'تعديل واجب / تكليف' : 'إضافة واجب أو تكليف جديد'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!assignForm.title.trim()) {
              setAssignErr('عنوان الواجب مطلوب.');
              return;
            }
            saveAssignMut.mutate({
              title: assignForm.title.trim(),
              type: assignForm.type,
              dueDate: assignForm.dueDate || null,
              estimatedMinutes: assignForm.estimatedMinutes ? Number(assignForm.estimatedMinutes) : null,
              priority: assignForm.priority,
              status: assignForm.status,
            });
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg">العنوان *</label>
            <input
              type="text"
              value={assignForm.title}
              onChange={(e) => setAssignForm((f) => ({ ...f, title: e.target.value }))}
              required
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg">نوع المهمة</label>
            <select
              value={assignForm.type}
              onChange={(e) => setAssignForm((f) => ({ ...f, type: e.target.value }))}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg"
            >
              <option value="homework">واجب منزلي</option>
              <option value="assignment">تكليف أسبوعي</option>
              <option value="project">مشروع فصلي</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg">تاريخ الاستحقاق</label>
              <input
                type="date"
                dir="ltr"
                value={assignForm.dueDate}
                onChange={(e) => setAssignForm((f) => ({ ...f, dueDate: e.target.value }))}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg bidi-plaintext"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg">الوقت التقديري (د)</label>
              <input
                type="number"
                min={0}
                dir="ltr"
                value={assignForm.estimatedMinutes}
                onChange={(e) => setAssignForm((f) => ({ ...f, estimatedMinutes: e.target.value }))}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg bidi-plaintext"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg">الأولوية</label>
              <select
                value={assignForm.priority}
                onChange={(e) => setAssignForm((f) => ({ ...f, priority: e.target.value }))}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg"
              >
                <option value="low">منخفضة</option>
                <option value="medium">متوسطة</option>
                <option value="high">عالية</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg">الحالة</label>
              <select
                value={assignForm.status}
                onChange={(e) => setAssignForm((f) => ({ ...f, status: e.target.value }))}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg"
              >
                <option value="pending">قيد الانتظار</option>
                <option value="in_progress">قيد الإنجاز</option>
                <option value="completed">مكتمل ومسلّم</option>
              </select>
            </div>
          </div>

          {assignErr && <p className="text-xs text-danger">{assignErr}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAssignModal(null)}>
              إلغاء
            </Button>
            <Button type="submit" loading={saveAssignMut.isPending}>
              {assignModal?.mode === 'edit' ? 'حفظ التعديلات' : 'إضافة الواجب'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Exam Modal */}
      <Modal
        open={Boolean(examModal)}
        onOpenChange={(open) => !open && setExamModal(null)}
        maxWidth="max-w-md"
        title={examModal?.mode === 'edit' ? 'تعديل اختبار / كويز' : 'إضافة امتحان أو كويز جديد'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!examForm.title.trim() || !examForm.examDate) {
              setExamErr('عنوان الاختبار وتاريخه مطلوبان.');
              return;
            }
            saveExamMut.mutate({
              title: examForm.title.trim(),
              examType: examForm.examType,
              examDate: examForm.examDate,
              weight: examForm.weight !== '' ? Number(examForm.weight) : null,
              obtainedScore: examForm.obtainedScore !== '' ? Number(examForm.obtainedScore) : null,
            });
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg">عنوان الاختبار *</label>
            <input
              type="text"
              value={examForm.title}
              onChange={(e) => setExamForm((f) => ({ ...f, title: e.target.value }))}
              required
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg">نوع الاختبار</label>
            <select
              value={examForm.examType}
              onChange={(e) => setExamForm((f) => ({ ...f, examType: e.target.value }))}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg"
            >
              <option value="quiz">اختبار قصير (كويز)</option>
              <option value="midterm">امتحان نصفي</option>
              <option value="final">امتحان نهائي</option>
              <option value="practical">امتحان عملي / شفوي</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg">تاريخ الاختبار *</label>
              <input
                type="date"
                dir="ltr"
                value={examForm.examDate}
                onChange={(e) => setExamForm((f) => ({ ...f, examDate: e.target.value }))}
                required
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg bidi-plaintext"
              />
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-fg">الوزن (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                step={0.5}
                dir="ltr"
                value={examForm.weight}
                onChange={(e) => setExamForm((f) => ({ ...f, weight: e.target.value }))}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg bidi-plaintext"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-fg">
              الدرجة المحصلة % (اختياري — لحساب النهائي)
            </label>
            <input
              type="number"
              min={0}
              max={100}
              step={0.5}
              dir="ltr"
              value={examForm.obtainedScore}
              onChange={(e) => setExamForm((f) => ({ ...f, obtainedScore: e.target.value }))}
              placeholder="مثال: 88"
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg placeholder:text-fg-tertiary bidi-plaintext"
            />
          </div>

          {examErr && <p className="text-xs text-danger">{examErr}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setExamModal(null)}>
              إلغاء
            </Button>
            <Button type="submit" loading={saveExamMut.isPending}>
              {examModal?.mode === 'edit' ? 'حفظ التعديلات' : 'إضافة الاختبار'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`تأكيد حذف ${deleting?.category === 'exam' ? 'الاختبار' : 'الواجب'}`}
        description={`هل أنت متأكد من حذف "${deleting?.title || ''}"؟`}
        confirmLabel="تأكيد الحذف"
        loading={deleteMut.isPending}
        onConfirm={() => deleting && deleteMut.mutate(deleting)}
      />
    </div>
  );
}
