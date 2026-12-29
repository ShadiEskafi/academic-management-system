import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  ArrowLeft,
  Plus,
  Edit3,
  Trash2,
  Check,
  BookOpen,
} from 'lucide-react';
import { supabase } from '../api/supabaseClient.js';
import {
  fetchCoursesBySemester,
  createCourse,
  updateCourse,
  deleteCourse,
} from '../api/courses.js';
import {
  fetchIncompleteLeafTopics,
  createTopic,
  completeTopicAndAdvance,
} from '../api/topics.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { queryKeys } from '../lib/queryClient.js';
import { Card } from '../components/ui/Card.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmModal } from '../components/ui/ConfirmModal.jsx';
import { PageSkeleton } from '../components/ui/Skeleton.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { LogAchievementModal } from '../features/courses/LogAchievementModal.jsx';

const DIFF_META = {
  easy: { label: 'سهل', variant: 'emerald' },
  medium: { label: 'متوسط', variant: 'amber' },
  hard: { label: 'صعب', variant: 'coral' },
};

const PRIO_LABEL = {
  low: 'أولوية منخفضة',
  medium: 'أولوية متوسطة',
  high: 'أولوية عالية',
};

export default function CoursesPage() {
  const { semesterId } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [title, setTitle] = useState('');
  const [creditHours, setCreditHours] = useState('3');
  const [difficulty, setDifficulty] = useState('');
  const [priority, setPriority] = useState('medium');
  const [formError, setFormError] = useState('');

  const [editing, setEditing] = useState(null);
  const [editForm, setEditForm] = useState({ title: '', creditHours: 3, difficulty: 'medium', priority: 'medium' });
  const [editError, setEditError] = useState('');

  const [deleting, setDeleting] = useState(null);
  const [deleteError, setDeleteError] = useState('');

  const [achCourseId, setAchCourseId] = useState(null);
  const [achTopics, setAchTopics] = useState([]);
  const [achSaving, setAchSaving] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.courses(semesterId),
    queryFn: async () => {
      const [semRes, coursesRes] = await Promise.all([
        supabase.from('semesters').select('*').eq('id', semesterId).maybeSingle(),
        fetchCoursesBySemester(semesterId),
      ]);
      if (semRes.error) throw semRes.error;
      if (!semRes.data) throw new Error('لم يتم العثور على الفصل الدراسي المطلوب.');
      if (coursesRes.error) throw coursesRes.error;
      return { semester: semRes.data, courses: coursesRes.courses };
    },
    enabled: Boolean(semesterId),
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: queryKeys.courses(semesterId) });
    qc.invalidateQueries({ queryKey: queryKeys.dashboard(user?.id) });
    qc.invalidateQueries({ queryKey: ['planner', user?.id] });
  };

  const createMut = useMutation({
    mutationFn: (payload) => createCourse({ semesterId, ...payload }),
    onSuccess: (res) => {
      if (res.error) {
        setFormError(res.error.message || 'حدث خطأ أثناء إضافة المساق');
        return;
      }
      setTitle('');
      setCreditHours('3');
      setDifficulty('');
      setPriority('medium');
      setFormError('');
      showToast('تمت إضافة المساق بنجاح', 'success');
      invalidate();
    },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, updates }) => updateCourse(id, updates),
    onSuccess: (res) => {
      if (res.error) {
        setEditError(res.error.message || 'فشل حفظ التعديلات');
        return;
      }
      setEditing(null);
      showToast('تم تحديث بيانات المساق', 'success');
      invalidate();
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id) => deleteCourse(id),
    onSuccess: (res) => {
      if (res.error) {
        setDeleteError(res.error.message || 'فشل حذف المساق');
        return;
      }
      setDeleting(null);
      showToast('تم حذف المساق نهائياً', 'info');
      invalidate();
    },
  });

  async function openLogAchievement(courseId) {
    const { topics, error: tErr } = await fetchIncompleteLeafTopics(courseId);
    if (tErr) {
      showToast('تعذر تحميل قائمة المواضيع', 'error');
      return;
    }
    setAchTopics(topics);
    setAchCourseId(courseId);
  }

  async function handleLogAchievementSubmit(payload) {
    if (!achCourseId) return { error: new Error('المساق غير محدد') };
    setAchSaving(true);
    try {
      let topicId = payload.topicId;
      if (payload.mode === 'new') {
        const { topic, error: cErr } = await createTopic({
          courseId: achCourseId,
          parentId: null,
          title: payload.title,
        });
        if (cErr) return { error: cErr };
        topicId = topic.id;
      }
      const { error: advErr } = await completeTopicAndAdvance(achCourseId, topicId);
      if (advErr) return { error: advErr };
      showToast('تم تسجيل الإنجاز وتحديث موضعك', 'success');
      invalidate();
      return { error: null };
    } finally {
      setAchSaving(false);
    }
  }

  if (isLoading) return <PageSkeleton cards={3} />;
  if (error) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <ErrorState title="تعذر تحميل المساقات" message={error.message} onRetry={refetch} />
      </div>
    );
  }

  const semester = data?.semester;
  const courses = data?.courses || [];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <nav>
        <button
          type="button"
          onClick={() => navigate('/semesters')}
          className="inline-flex items-center gap-1.5 text-sm text-fg-secondary hover:text-fg transition-colors cursor-pointer"
        >
          <ArrowRight size={16} />
          <span>العودة إلى الفصول الدراسية</span>
        </button>
      </nav>

      <header>
        <h1 className="text-2xl font-extrabold text-fg">{semester?.title || 'المساقات الدراسية'}</h1>
        <p className="mt-1 text-sm text-fg-secondary">
          إدارة مساقات الفصل الدراسي، متابعة الإنجاز وموضع التوقف الحالي.
        </p>
      </header>

      {/* Add Course Form */}
      <Card className="p-5 space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-fg">
          <Plus size={16} className="text-amber" />
          <span>إضافة مساق جديد</span>
        </h2>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim() || !creditHours || !difficulty) {
              setFormError('يرجى إدخال اسم المساق والساعات المعتمدة ومستوى الصعوبة.');
              return;
            }
            createMut.mutate({
              title: title.trim(),
              creditHours: Number(creditHours),
              difficulty,
              priority,
            });
          }}
          className="space-y-3"
        >
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="اسم المساق (مثال: تحليل وتصميم الخوارزميات)"
            required
            className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
          />

          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="number"
              min={1}
              value={creditHours}
              onChange={(e) => setCreditHours(e.target.value)}
              placeholder="الساعات المعتمدة *"
              required
              dir="ltr"
              className="rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none bidi-plaintext"
            />

            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              required
              className="rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
            >
              <option value="" disabled>
                الصعوبة *
              </option>
              <option value="easy">سهل</option>
              <option value="medium">متوسط</option>
              <option value="hard">صعب</option>
            </select>

            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value)}
              className="rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
            >
              <option value="low">أولوية: منخفضة</option>
              <option value="medium">أولوية: متوسطة</option>
              <option value="high">أولوية: مرتفعة</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <p className="text-xs text-fg-tertiary">
              * الساعات المعتمدة ومستوى الصعوبة إجباريان لحساب أولوية الجدولة الذكية.
            </p>
            <Button type="submit" loading={createMut.isPending}>
              <Plus size={16} />
              <span>إضافة المساق</span>
            </Button>
          </div>
        </form>
        {formError && <p className="text-xs text-danger">{formError}</p>}
      </Card>

      {/* Courses Grid */}
      {courses.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={28} />}
          title="لا توجد مساقات مضافة بعد"
          description="أضف أول مساق لهذا الفصل الدراسي لبناء شجرة المواضيع والاستحقاقات."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => {
            const diff = DIFF_META[c.difficulty] || { label: c.difficulty, variant: 'neutral' };
            const pct = Math.min(100, Math.max(0, Number(c.progressPercentage ?? c.progress ?? 0)));
            return (
              <Card
                key={c.id}
                interactive
                onClick={() => navigate(`/semesters/${semesterId}/courses/${c.id}`)}
                className="flex flex-col justify-between gap-4 p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-fg leading-snug">{c.title}</h3>
                    <div
                      className="flex shrink-0 items-center gap-1"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="icon"
                        aria-label="تعديل المساق"
                        onClick={() => {
                          setEditing(c);
                          setEditForm({
                            title: c.title,
                            creditHours: c.credit_hours,
                            difficulty: c.difficulty,
                            priority: c.priority || 'medium',
                          });
                          setEditError('');
                        }}
                      >
                        <Edit3 size={15} />
                      </Button>
                      <Button
                        variant="icon"
                        aria-label="حذف المساق"
                        className="text-danger hover:bg-danger-soft"
                        onClick={() => {
                          setDeleteError('');
                          setDeleting(c);
                        }}
                      >
                        <Trash2 size={15} />
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="neutral" className="tabular-nums bidi-plaintext" dir="ltr">
                      {c.credit_hours} CH
                    </Badge>
                    <Badge variant={diff.variant}>{diff.label}</Badge>
                    <Badge variant="neutral">{PRIO_LABEL[c.priority] || c.priority}</Badge>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-xs text-fg-secondary">
                      <span>التقدم</span>
                      <span className="font-bold text-fg tabular-nums">{pct}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-elevated">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-emerald to-amber transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-line-subtle bg-elevated/50 px-3 py-2">
                    <span className="block text-[11px] text-fg-tertiary">آخر موضع دراسة:</span>
                    <div className={`truncate text-xs font-semibold ${c.current_position_topic_title ? 'text-amber' : 'text-fg-tertiary'}`}>
                      {c.current_position_topic_title || 'لا يوجد موضع مسجل حتى الآن'}
                    </div>
                  </div>
                </div>

                <div
                  className="flex items-center justify-between gap-2 border-t border-line-subtle pt-3"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openLogAchievement(c.id)}
                  >
                    <Check size={14} className="text-emerald" />
                    <span>سجّل إنجاز</span>
                  </Button>

                  {c.current_position_topic_id ? (
                    <Button
                      size="sm"
                      onClick={() =>
                        navigate(
                          `/semesters/${semesterId}/courses/${c.id}?topicId=${encodeURIComponent(c.current_position_topic_id)}`
                        )
                      }
                    >
                      <span>أكمل من هون</span>
                      <ArrowLeft size={14} />
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => navigate(`/semesters/${semesterId}/courses/${c.id}`)}
                    >
                      <span>فتح المساق</span>
                      <ArrowLeft size={14} />
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Edit Modal */}
      <Modal
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
        title="تعديل بيانات المساق"
        description="تحديث معلومات المساق، الساعات المعتمدة ومستوى الصعوبة."
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!editForm.title.trim()) {
              setEditError('اسم المساق مطلوب.');
              return;
            }
            updateMut.mutate({
              id: editing.id,
              updates: {
                title: editForm.title.trim(),
                creditHours: Number(editForm.creditHours),
                difficulty: editForm.difficulty,
                priority: editForm.priority,
              },
            });
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label htmlFor="ec-title" className="block text-xs font-semibold text-fg">
              اسم المساق *
            </label>
            <input
              id="ec-title"
              type="text"
              value={editForm.title}
              onChange={(e) => setEditForm((f) => ({ ...f, title: e.target.value }))}
              required
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="ec-ch" className="block text-xs font-semibold text-fg">
                الساعات المعتمدة *
              </label>
              <input
                id="ec-ch"
                type="number"
                min={1}
                dir="ltr"
                value={editForm.creditHours}
                onChange={(e) => setEditForm((f) => ({ ...f, creditHours: e.target.value }))}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg bidi-plaintext"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="ec-diff" className="block text-xs font-semibold text-fg">
                الصعوبة *
              </label>
              <select
                id="ec-diff"
                value={editForm.difficulty}
                onChange={(e) => setEditForm((f) => ({ ...f, difficulty: e.target.value }))}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg"
              >
                <option value="easy">سهل</option>
                <option value="medium">متوسط</option>
                <option value="hard">صعب</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ec-prio" className="block text-xs font-semibold text-fg">
              الأولوية التقديرية
            </label>
            <select
              id="ec-prio"
              value={editForm.priority}
              onChange={(e) => setEditForm((f) => ({ ...f, priority: e.target.value }))}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg"
            >
              <option value="low">منخفضة</option>
              <option value="medium">متوسطة</option>
              <option value="high">مرتفعة</option>
            </select>
          </div>

          {editError && <p className="text-xs text-danger">{editError}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditing(null)}>
              إلغاء
            </Button>
            <Button type="submit" loading={updateMut.isPending}>
              حفظ التعديلات
            </Button>
          </div>
        </form>
      </Modal>

      {/* Type-to-Confirm Delete Modal */}
      <ConfirmModal
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="حذف المساق نهائياً"
        description={`أنت على وشك حذف "${deleting?.title || ''}".`}
        warning="هذا الإجراء سيحذف شجرة المواضيع وسجلات الإنجاز وجلسات المذاكرة التابعة لهذا المساق."
        requireMatchText={deleting?.title || ''}
        confirmLabel="حذف المساق"
        loading={deleteMut.isPending}
        error={deleteError}
        onConfirm={() => deleting && deleteMut.mutate(deleting.id)}
      />

      <LogAchievementModal
        open={Boolean(achCourseId)}
        onOpenChange={(open) => !open && setAchCourseId(null)}
        existingTopics={achTopics}
        loading={achSaving}
        onSubmit={handleLogAchievementSubmit}
      />
    </div>
  );
}
