import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Plus, Edit3, Trash2, Check, ArrowLeft } from 'lucide-react';
import {
  fetchSemesters,
  createSemester,
  updateSemester,
  deleteSemester,
  setCurrentSemester,
} from '../api/semesters.js';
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
import { cn } from '../utils/cn.js';

function getSemesterStatus(status) {
  if (status === 'active' || status === 'in_progress') {
    return { label: 'قيد الدراسة', variant: 'amber' };
  }
  if (status === 'completed') {
    return { label: 'مكتمل', variant: 'emerald' };
  }
  return { label: 'مخطط له', variant: 'neutral' };
}

export default function SemestersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [newTitle, setNewTitle] = useState('');
  const [formError, setFormError] = useState('');
  const [editing, setEditing] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editStatus, setEditStatus] = useState('planned');
  const [editError, setEditError] = useState('');
  const [deleting, setDeleting] = useState(null);
  const [deleteError, setDeleteError] = useState('');

  const { data: semesters = [], isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.semesters(user?.id),
    queryFn: async () => {
      const res = await fetchSemesters();
      if (res.error) throw res.error;
      return res.semesters;
    },
    enabled: Boolean(user?.id),
  });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: queryKeys.semesters(user?.id) });
    qc.invalidateQueries({ queryKey: queryKeys.dashboard(user?.id) });
    qc.invalidateQueries({ queryKey: ['planner', user?.id] });
  };

  const createMut = useMutation({
    mutationFn: (title) => createSemester({ title }),
    onSuccess: (res) => {
      if (res.error) {
        setFormError(res.error.message || 'حدث خطأ أثناء إضافة الفصل');
        return;
      }
      setNewTitle('');
      setFormError('');
      showToast('تمت إضافة الفصل الدراسي بنجاح', 'success');
      invalidateAll();
    },
  });

  const updateMut = useMutation({
    mutationFn: ({ id, title, status }) => updateSemester(id, { title, status }),
    onSuccess: (res) => {
      if (res.error) {
        setEditError(res.error.message || 'فشل حفظ التعديلات');
        return;
      }
      setEditing(null);
      showToast('تم تعديل بيانات الفصل بنجاح', 'success');
      invalidateAll();
    },
  });

  const deleteMut = useMutation({
    mutationFn: (id) => deleteSemester(id),
    onSuccess: (res) => {
      if (res.error) {
        setDeleteError(res.error.message || 'فشل حذف الفصل الدراسي');
        return;
      }
      setDeleting(null);
      showToast('تم حذف الفصل الدراسي نهائياً', 'info');
      invalidateAll();
    },
  });

  const setCurrentMut = useMutation({
    mutationFn: (id) => setCurrentSemester(id),
    onSuccess: (res) => {
      if (res.error) {
        showToast('حدث خطأ أثناء تعيين الفصل الحالي', 'error');
        return;
      }
      showToast('تم تعيين الفصل كفصل حالي نشط بنجاح', 'success');
      invalidateAll();
    },
  });

  function openEdit(sem) {
    setEditing(sem);
    setEditTitle(sem.title || '');
    setEditStatus(sem.status === 'in_progress' ? 'active' : sem.status || 'planned');
    setEditError('');
  }

  if (isLoading) return <PageSkeleton cards={3} />;
  if (error) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <ErrorState title="تعذر تحميل الفصول الدراسية" message={error.message} onRetry={refetch} />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <header>
        <h1 className="flex items-center gap-2.5 text-2xl font-extrabold text-fg">
          <BookOpen size={25} className="text-amber" />
          <span>الفصول الدراسية</span>
        </h1>
        <p className="mt-1 text-sm text-fg-secondary">
          إدارة ومتابعة فصولك الدراسية والمساقات التابعة لها.
        </p>
      </header>

      <Card className="p-4 sm:p-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const clean = newTitle.trim();
            if (!clean) {
              setFormError('اسم الفصل الدراسي مطلوب.');
              return;
            }
            createMut.mutate(clean);
          }}
          className="flex flex-wrap items-center gap-3"
        >
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="اسم الفصل الدراسي (مثال: الفصل الأول 2026/2027)"
            className="min-w-60 flex-1 rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
          />
          <Button type="submit" loading={createMut.isPending}>
            <Plus size={16} />
            <span>إضافة فصل دراسي</span>
          </Button>
        </form>
        {formError && <p className="mt-2 text-xs text-danger">{formError}</p>}
      </Card>

      {semesters.length === 0 ? (
        <EmptyState
          icon={<BookOpen size={28} />}
          title="لا توجد فصول دراسية بعد"
          description="أضف أول فصل دراسي لتنظيم مساقاتك ومحتواها الأكاديمي."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {semesters.map((s) => {
            const st = getSemesterStatus(s.status);
            return (
              <Card
                key={s.id}
                interactive
                onClick={() => navigate(`/semesters/${s.id}/courses`)}
                className={cn(
                  'flex flex-col justify-between gap-4 p-5',
                  s.is_current && 'border-amber/70'
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-2 min-w-0">
                    <h2 className="text-base font-bold text-fg leading-snug break-words">{s.title}</h2>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant={st.variant}>{st.label}</Badge>
                      {s.is_current && (
                        <Badge variant="emerald">
                          <Check size={12} />
                          <span>الفصل الحالي</span>
                        </Badge>
                      )}
                    </div>
                  </div>

                  <div
                    className="flex shrink-0 items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {!s.is_current && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={setCurrentMut.isPending}
                        onClick={() => setCurrentMut.mutate(s.id)}
                      >
                        تعيين كحالي
                      </Button>
                    )}
                    <Button
                      variant="icon"
                      onClick={() => openEdit(s)}
                      aria-label="تعديل الفصل"
                      title="تعديل الفصل"
                    >
                      <Edit3 size={15} />
                    </Button>
                    <Button
                      variant="icon"
                      onClick={() => {
                        setDeleteError('');
                        setDeleting(s);
                      }}
                      aria-label="حذف الفصل"
                      title="حذف الفصل"
                      className="text-danger hover:bg-danger-soft"
                    >
                      <Trash2 size={15} />
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-line-subtle pt-3 text-xs">
                  <span className="text-fg-tertiary">المساقات الدراسية</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-amber">
                    <span>فتح المساقات</span>
                    <ArrowLeft size={14} />
                  </span>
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
        title="تعديل الفصل الدراسي"
        description="قم بتحديث اسم الفصل الدراسي وحالته الأكاديمية."
        maxWidth="max-w-md"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!editTitle.trim()) {
              setEditError('اسم الفصل الدراسي مطلوب.');
              return;
            }
            updateMut.mutate({ id: editing.id, title: editTitle.trim(), status: editStatus });
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <label htmlFor="edit-sem-title" className="block text-xs font-semibold text-fg">
              اسم الفصل الدراسي *
            </label>
            <input
              id="edit-sem-title"
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="edit-sem-status" className="block text-xs font-semibold text-fg">
              الحالة الأكاديمية
            </label>
            <select
              id="edit-sem-status"
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value)}
              className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
            >
              <option value="active">فصل حالي نشط</option>
              <option value="planned">مخطط له / قادم</option>
              <option value="completed">مكتمل</option>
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

      {/* Delete Confirm Modal */}
      <ConfirmModal
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
        title="تأكيد حذف الفصل الدراسي"
        description={
          <span>
            هل أنت متأكد من رغبتك في حذف <strong>{deleting?.title}</strong>؟
          </span>
        }
        warning="سيتم حذف جميع المساقات والمواضيع المرتبطة بهذا الفصل نهائياً."
        confirmLabel="حذف الفصل نهائياً"
        loading={deleteMut.isPending}
        error={deleteError}
        onConfirm={() => deleting && deleteMut.mutate(deleting.id)}
      />
    </div>
  );
}
