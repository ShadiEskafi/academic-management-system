import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Play,
  FolderTree,
  Calendar,
  Plus,
  Check,
  AlertTriangle,
  Bookmark,
} from 'lucide-react';
import { supabase } from '../api/supabaseClient.js';
import {
  fetchTopicTree,
  createTopic,
  updateTopic,
  updateTopicStatus,
  completeTopicAndAdvance,
  markAllCourseTopicsCompleted,
  deleteTopic,
} from '../api/topics.js';
import { fetchCourseStudyStats } from '../api/studySessions.js';
import { getUpcomingUrgentAssessment } from '../api/assessments.js';
import { updateCourseCurrentPosition } from '../api/courses.js';
import { useStudySession } from '../context/StudySessionContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { queryKeys } from '../lib/queryClient.js';
import {
  buildTopicTree,
  calculateLeafProgress,
  getOrderedLeafTopics,
  computeCascadedParentStatuses,
} from '../utils/courseProgress.js';
import { Card } from '../components/ui/Card.jsx';
import { Badge } from '../components/ui/Badge.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { ConfirmModal } from '../components/ui/ConfirmModal.jsx';
import { PageSkeleton } from '../components/ui/Skeleton.jsx';
import { EmptyState } from '../components/ui/EmptyState.jsx';
import { ErrorState } from '../components/ui/ErrorState.jsx';
import { SessionSetupModal } from '../components/layout/SessionSetupModal.jsx';
import { TopicNode } from '../features/courses/TopicNode.jsx';
import { TopicDetailsModal } from '../features/courses/TopicDetailsModal.jsx';
import { AssessmentsTable } from '../features/courses/AssessmentsTable.jsx';
import { StudySessionLog } from '../features/courses/StudySessionLog.jsx';
import { cn } from '../utils/cn.js';

function formatStudyDuration(seconds, count) {
  if (!count && !seconds) return 'لم تبدأ بعد';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = String(seconds % 60).padStart(2, '0');
  if (hrs > 0) return `${hrs}:${String(mins).padStart(2, '0')}:${secs} ساعة`;
  return `${mins}:${secs} دقيقة`;
}

export default function CourseDetailPage() {
  const { semesterId, courseId } = useParams();
  const [searchParams] = useSearchParams();
  const deepLinkTopicId = searchParams.get('topicId');

  const navigate = useNavigate();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const { isSessionActive, startSession, lastCompletedEvent } = useStudySession();

  const [activeTab, setActiveTab] = useState('tree');
  const [prevCourseId, setPrevCourseId] = useState(courseId);
  const [optimisticTopics, setOptimisticTopics] = useState(null);
  const [prevServerTopics, setPrevServerTopics] = useState(null);
  const [manualPositionId, setManualPositionId] = useState(undefined);
  const [prevCompletedAt, setPrevCompletedAt] = useState(null);
  const [expandedIdsOverride, setExpandedIdsOverride] = useState(null);
  const [highlightedId, setHighlightedId] = useState(null);
  const scrolledRef = useRef(false);

  if (courseId !== prevCourseId) {
    setPrevCourseId(courseId);
    setOptimisticTopics(null);
    setPrevServerTopics(null);
    setManualPositionId(undefined);
    setExpandedIdsOverride(null);
  }

  const [setupOpen, setSetupOpen] = useState(false);
  const [topicFormOpen, setTopicFormOpen] = useState(false);
  const [parentForNew, setParentForNew] = useState(null);
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [topicFormSaving, setTopicFormSaving] = useState(false);

  const [editingTopic, setEditingTopic] = useState(null);
  const [editTopicTitle, setEditTopicTitle] = useState('');
  const [editTopicSaving, setEditTopicSaving] = useState(false);

  const [deletingTopic, setDeletingTopic] = useState(null); // { topic, isParent, childCount }
  const [deleteSaving, setDeleteSaving] = useState(false);

  const [completeAllOpen, setCompleteAllOpen] = useState(false);
  const [completeAllSaving, setCompleteAllSaving] = useState(false);

  const [detailsTopic, setDetailsTopic] = useState(null);
  const [detailsSaving, setDetailsSaving] = useState(false);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.courseDetail(courseId),
    queryFn: async () => {
      const [treeRes, statsRes, courseRes, urgent] = await Promise.all([
        fetchTopicTree(courseId),
        fetchCourseStudyStats(courseId),
        supabase.from('courses').select('*').eq('id', courseId).maybeSingle(),
        getUpcomingUrgentAssessment(courseId),
      ]);
      if (treeRes.error) throw treeRes.error;
      if (courseRes.error) throw courseRes.error;
      return {
        topics: treeRes.topics || [],
        studyStats: statsRes || { totalSeconds: 0, completedSessionsCount: 0 },
        course: courseRes.data,
        urgentAssessment: urgent,
      };
    },
    enabled: Boolean(courseId),
  });

  // Reset optimistic topics when fresh server data arrives
  if (data?.topics && data.topics !== prevServerTopics) {
    setPrevServerTopics(data.topics);
    if (optimisticTopics !== null) {
      setOptimisticTopics(null);
    }
  }

  // Update active position when a live session completes for this course
  if (lastCompletedEvent?.at && lastCompletedEvent.at !== prevCompletedAt) {
    setPrevCompletedAt(lastCompletedEvent.at);
    if (lastCompletedEvent.courseId === courseId && lastCompletedEvent.nextTopicId) {
      setManualPositionId(lastCompletedEvent.nextTopicId);
    }
  }

  const localTopics = useMemo(
    () => optimisticTopics ?? data?.topics ?? [],
    [optimisticTopics, data?.topics]
  );

  const defaultPositionId = useMemo(() => {
    if (localTopics.length === 0) return deepLinkTopicId || null;
    const allDone = localTopics.every((t) => t.status === 'completed');
    if (allDone) return null;
    const preferred = deepLinkTopicId || data?.course?.current_position_topic_id;
    const found = preferred && localTopics.find((t) => t.id === preferred && t.status !== 'completed');
    if (found) return found.id;
    const firstIncomplete = getOrderedLeafTopics(localTopics).find((t) => t.status !== 'completed');
    return firstIncomplete?.id || null;
  }, [localTopics, deepLinkTopicId, data?.course?.current_position_topic_id]);

  const activePositionId = manualPositionId === undefined ? defaultPositionId : manualPositionId;

  const defaultExpandedIds = useMemo(() => {
    const next = new Set();
    const byId = new Map(localTopics.map((t) => [t.id, t]));
    if (activePositionId) {
      let cur = byId.get(activePositionId);
      while (cur?.parent_id) {
        next.add(cur.parent_id);
        cur = byId.get(cur.parent_id);
      }
    }
    localTopics.filter((t) => !t.parent_id).forEach((t) => next.add(t.id));
    return next;
  }, [localTopics, activePositionId]);

  const expandedIds = expandedIdsOverride ?? defaultExpandedIds;

  // Smooth scroll & pulse highlight when opened via ?topicId= deep link
  useEffect(() => {
    if (!deepLinkTopicId || scrolledRef.current || localTopics.length === 0) return;
    const target = document.getElementById(`topic-node-${deepLinkTopicId}`);
    if (!target) return;
    scrolledRef.current = true;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    let timerId = null;
    const rafId = requestAnimationFrame(() => {
      setHighlightedId(deepLinkTopicId);
      timerId = setTimeout(() => setHighlightedId(null), 2400);
    });
    return () => {
      cancelAnimationFrame(rafId);
      if (timerId) clearTimeout(timerId);
    };
  }, [deepLinkTopicId, localTopics]);

  const metrics = useMemo(() => calculateLeafProgress(localTopics), [localTopics]);
  const tree = useMemo(() => buildTopicTree(localTopics), [localTopics]);
  const allCompleted = localTopics.length > 0 && localTopics.every((t) => t.status === 'completed');
  const activePositionTopic = useMemo(
    () => (activePositionId ? localTopics.find((t) => t.id === activePositionId) || null : null),
    [localTopics, activePositionId]
  );

  const invalidateCourse = () => {
    qc.invalidateQueries({ queryKey: queryKeys.courseDetail(courseId) });
    qc.invalidateQueries({ queryKey: queryKeys.courses(semesterId) });
    qc.invalidateQueries({ queryKey: ['dashboard'] });
  };

  function toggleExpand(topicId) {
    setExpandedIdsOverride((prev) => {
      const next = new Set(prev ?? defaultExpandedIds);
      if (next.has(topicId)) next.delete(topicId);
      else next.add(topicId);
      return next;
    });
  }

  function expandAncestors(topicId, topicsList) {
    const byId = new Map(topicsList.map((t) => [t.id, t]));
    setExpandedIdsOverride((prev) => {
      const next = new Set(prev ?? defaultExpandedIds);
      let cur = byId.get(topicId);
      while (cur?.parent_id) {
        next.add(cur.parent_id);
        cur = byId.get(cur.parent_id);
      }
      return next;
    });
  }

  async function handleStatusChange(topicId, newStatus, prevStatus) {
    const optimistic = computeCascadedParentStatuses(
      localTopics.map((t) => (t.id === topicId ? { ...t, status: newStatus } : t))
    );
    setOptimisticTopics(optimistic);

    if (newStatus === 'completed') {
      const { nextTopicId, error: err } = await completeTopicAndAdvance(courseId, topicId);
      if (err) {
        setOptimisticTopics(computeCascadedParentStatuses(
          localTopics.map((t) => (t.id === topicId ? { ...t, status: prevStatus } : t))
        ));
        showToast(err.message || 'فشل تحديث حالة الموضوع', 'error');
        return;
      }
      setManualPositionId(nextTopicId);
      if (nextTopicId) {
        expandAncestors(nextTopicId, optimistic);
        setHighlightedId(nextTopicId);
        setTimeout(() => setHighlightedId(null), 2000);
      }
    } else {
      const { error: err } = await updateTopicStatus(topicId, newStatus);
      if (err) {
        setOptimisticTopics(computeCascadedParentStatuses(
          localTopics.map((t) => (t.id === topicId ? { ...t, status: prevStatus } : t))
        ));
        showToast(err.message || 'فشل تحديث حالة الموضوع', 'error');
        return;
      }

      const orderedLeaves = getOrderedLeafTopics(optimistic);
      const changedIdx = orderedLeaves.findIndex((t) => t.id === topicId);
      const currIdx = activePositionId ? orderedLeaves.findIndex((t) => t.id === activePositionId) : -1;
      if (!activePositionId || currIdx === -1 || (changedIdx !== -1 && changedIdx < currIdx)) {
        setManualPositionId(topicId);
        expandAncestors(topicId, optimistic);
        updateCourseCurrentPosition(courseId, topicId).catch(() => {});
        setHighlightedId(topicId);
        setTimeout(() => setHighlightedId(null), 2000);
      }
    }

    invalidateCourse();
  }

  async function handleCreateTopic(e) {
    e.preventDefault();
    if (!newTopicTitle.trim()) return;
    setTopicFormSaving(true);
    const { topic, error: err } = await createTopic({
      courseId,
      parentId: parentForNew?.id || null,
      title: newTopicTitle.trim(),
    });
    setTopicFormSaving(false);
    if (err) {
      showToast(err.message || 'فشل إضافة الموضوع', 'error');
      return;
    }
    if (parentForNew?.id) {
      setExpandedIdsOverride((prev) => new Set(prev ?? defaultExpandedIds).add(parentForNew.id));
    }
    if (!activePositionId && topic?.id) setManualPositionId(topic.id);
    setNewTopicTitle('');
    setTopicFormOpen(false);
    setParentForNew(null);
    showToast('تمت إضافة الموضوع بنجاح', 'success');
    invalidateCourse();
  }

  async function handleEditTopicSubmit(e) {
    e.preventDefault();
    if (!editingTopic || !editTopicTitle.trim()) return;
    setEditTopicSaving(true);
    const { error: err } = await updateTopic(editingTopic.id, { title: editTopicTitle.trim() });
    setEditTopicSaving(false);
    if (err) {
      showToast(err.message || 'فشل تعديل الموضوع', 'error');
      return;
    }
    setEditingTopic(null);
    showToast('تم تعديل اسم الموضوع', 'success');
    invalidateCourse();
  }

  async function handleDeleteTopicConfirm() {
    if (!deletingTopic) return;
    setDeleteSaving(true);
    const { error: err } = await deleteTopic(deletingTopic.topic.id);
    setDeleteSaving(false);
    if (err) {
      showToast(err.message || 'فشل حذف الموضوع', 'error');
      return;
    }
    if (activePositionId === deletingTopic.topic.id) setManualPositionId(null);
    setDeletingTopic(null);
    showToast('تم حذف الموضوع', 'info');
    invalidateCourse();
  }

  async function handleCompleteAll() {
    setCompleteAllSaving(true);
    const { error: err } = await markAllCourseTopicsCompleted(courseId);
    setCompleteAllSaving(false);
    if (err) {
      showToast(err.message || 'فشل إكمال المواضيع', 'error');
      return;
    }
    setCompleteAllOpen(false);
    setManualPositionId(null);
    showToast('تم تحديد كافة مواضيع المساق كمكتملة', 'success');
    invalidateCourse();
  }

  async function handleSaveTopicDetails(topicId, updates) {
    setDetailsSaving(true);
    const { topic, error: err } = await updateTopic(topicId, updates);
    setDetailsSaving(false);
    if (err) {
      showToast(err.message || 'تعذر حفظ تفاصيل الموضوع', 'error');
      return { error: err };
    }
    setOptimisticTopics(
      localTopics.map((t) =>
        t.id === topicId
          ? {
              ...t,
              checkpoint_label: topic?.checkpoint_label ?? updates.checkpoint_label,
              resources: topic?.resources ?? updates.resources,
            }
          : t
      )
    );
    showToast('تم تحديث نقطة التوقف ومصادر الموضوع', 'success');
    invalidateCourse();
    return { error: null };
  }

  if (isLoading) return <PageSkeleton cards={3} />;
  if (error) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <ErrorState title="تعذر تحميل تفاصيل المساق" message={error.message} onRetry={refetch} />
      </div>
    );
  }

  const course = data?.course;
  const studyStats = data?.studyStats || { totalSeconds: 0, completedSessionsCount: 0 };
  const urgent = data?.urgentAssessment;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <nav>
        <button
          type="button"
          onClick={() => navigate(`/semesters/${semesterId}/courses`)}
          className="inline-flex items-center gap-1.5 text-sm text-fg-secondary hover:text-fg transition-colors cursor-pointer"
        >
          <ArrowRight size={16} />
          <span>العودة للمساقات</span>
        </button>
      </nav>

      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-fg">{course?.title || 'مساق دراسي'}</h1>
            {course?.code && (
              <Badge variant="neutral" className="font-mono bidi-plaintext" dir="ltr">
                {course.code}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-fg-secondary">
            مركز القيادة الأكاديمي: شجرة المحتوى، معدل التقدم، وجلسات المذاكرة.
          </p>
        </div>

        <Button
          disabled={isSessionActive}
          title={isSessionActive ? 'لديك جلسة مذاكرة نشطة حالياً' : undefined}
          onClick={() => setSetupOpen(true)}
        >
          <Play size={16} />
          <span>ابدأ جلسة دراسة</span>
        </Button>
      </header>

      {/* Urgent Assessment Banner */}
      {urgent && (
        <div
          className={cn(
            'flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3',
            urgent.diffDays < 0
              ? 'border-danger/40 bg-danger-soft text-danger'
              : 'border-line-amber bg-amber-soft text-amber'
          )}
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
            <AlertTriangle size={18} />
            <span>
              {urgent.diffDays < 0 ? 'استحقاق متأخر:' : 'استحقاق قادم قريباً:'}{' '}
              <strong>{urgent.title}</strong>
              {urgent.category === 'exam' && urgent.weight ? ` (وزن ${urgent.weight}%)` : ''}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-fg-secondary tabular-nums bidi-plaintext" dir="ltr">
              {urgent.date}
            </span>
            <Badge variant={urgent.diffDays < 0 ? 'danger' : 'amber'}>
              {urgent.diffDays < 0
                ? `متأخر بـ ${Math.abs(urgent.diffDays)} يوم`
                : urgent.diffDays === 0
                ? 'اليوم'
                : urgent.diffDays === 1
                ? 'غداً'
                : `متبقي ${urgent.diffDays} أيام`}
            </Badge>
          </div>
        </div>
      )}

      {/* Leaf-Only Metrics Card */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="text-sm font-bold text-fg">نسبة إنجاز المنهج الدراسي</span>
            <Badge variant="amber" className="tabular-nums">
              {metrics.progressPercent}%
            </Badge>
          </div>
          <span className="text-xs text-fg-secondary tabular-nums">
            تم إنجاز <strong className="text-fg">{metrics.completedTopics}</strong> من أصل{' '}
            <strong className="text-fg">{metrics.totalTopics}</strong> موضوع دراسي
          </span>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-elevated">
          <div
            className="h-full rounded-full bg-gradient-to-l from-emerald to-amber transition-all duration-300"
            style={{ width: `${metrics.progressPercent}%` }}
          />
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-line-subtle pt-3 sm:grid-cols-4">
          <div>
            <span className="block text-[11px] text-fg-tertiary">وقت المذاكرة الفعلي</span>
            <span className="text-sm font-bold text-fg tabular-nums">
              {formatStudyDuration(studyStats.totalSeconds, studyStats.completedSessionsCount)}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-fg-tertiary">الجلسات المكتملة</span>
            <span className="text-sm font-bold text-fg tabular-nums">
              {studyStats.completedSessionsCount} جلسات
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-fg-tertiary">قيد المتابعة</span>
            <span className="text-sm font-bold text-amber tabular-nums">
              {metrics.inProgressTopics} موضوع
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-fg-tertiary">بحاجة لمراجعة</span>
            <span className="text-sm font-bold text-coral tabular-nums">
              {metrics.needsReviewTopics} موضوع
            </span>
          </div>
        </div>

        {activePositionTopic?.checkpoint_label && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line-amber bg-amber-soft/40 px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-amber">
              <Bookmark size={14} />
              <span>آخر نقطة توقف ({activePositionTopic.title}):</span>
            </span>
            <button
              type="button"
              onClick={() => setDetailsTopic(activePositionTopic)}
              className="font-bold text-fg hover:text-amber transition-colors cursor-pointer"
            >
              {activePositionTopic.checkpoint_label}
            </button>
          </div>
        )}
      </Card>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-line" role="tablist">
        {[
          { key: 'tree', label: 'شجرة المحتوى الدراسي', icon: FolderTree },
          { key: 'assessments', label: 'الاستحقاقات والتقييمات', icon: Calendar },
          { key: 'log', label: 'سجل الجلسات', icon: Play },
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

      {/* Tab Content */}
      {activeTab === 'tree' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={localTopics.length === 0 || allCompleted}
              onClick={() => setCompleteAllOpen(true)}
            >
              <Check size={15} className="text-emerald" />
              <span>{allCompleted ? 'جميع المواضيع مكتملة' : 'إكمال جميع المواضيع'}</span>
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setParentForNew(null);
                setNewTopicTitle('');
                setTopicFormOpen(true);
              }}
            >
              <Plus size={15} />
              <span>إضافة موضوع رئيسي</span>
            </Button>
          </div>

          {tree.length === 0 ? (
            <EmptyState
              icon={<FolderTree size={30} />}
              title="لا توجد مواضيع دراسية بعد"
              description="أضف أول موضوع رئيسي لهذا المساق لتقسيم محتواه الأكاديمي إلى محطات واضحة."
            />
          ) : (
            <div className="space-y-1">
              {tree.map((node) => (
                <TopicNode
                  key={node.id}
                  topic={node}
                  currentTopicId={activePositionId}
                  expandedIds={expandedIds}
                  onToggleExpand={toggleExpand}
                  onStatusChange={handleStatusChange}
                  onAddChild={(parent) => {
                    setParentForNew(parent);
                    setNewTopicTitle('');
                    setTopicFormOpen(true);
                  }}
                  onOpenDetails={(topic) => setDetailsTopic(topic)}
                  onEdit={(topic) => {
                    setEditingTopic(topic);
                    setEditTopicTitle(topic.title);
                  }}
                  onDelete={(topic, isParent, childCount) =>
                    setDeletingTopic({ topic, isParent, childCount })
                  }
                  highlightedId={highlightedId}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'assessments' && (
        <AssessmentsTable
          courseId={courseId}
          courseTitle={course?.title || ''}
          onChange={invalidateCourse}
        />
      )}

      {activeTab === 'log' && (
        <StudySessionLog courseId={courseId} topics={localTopics} onChange={invalidateCourse} />
      )}

      {/* Session Setup Modal */}
      <SessionSetupModal
        open={setupOpen}
        onOpenChange={setSetupOpen}
        topics={localTopics}
        currentTopicId={activePositionId}
        onStart={({ topicId, topicTitle, durationMinutes }) =>
          startSession({
            courseId,
            courseTitle: course?.title || 'مساق دراسي',
            topicId,
            topicTitle,
            durationMinutes,
          })
        }
      />

      {/* Add Topic Modal */}
      <Modal
        open={topicFormOpen}
        onOpenChange={setTopicFormOpen}
        maxWidth="max-w-md"
        title={parentForNew ? 'إضافة موضوع فرعي' : 'إضافة موضوع رئيسي'}
        description={
          parentForNew
            ? `سيُضاف هذا الموضوع داخل: ${parentForNew.title}`
            : 'سيتم إنشاء موضوع في المستوى الرئيسي للمساق.'
        }
      >
        <form onSubmit={handleCreateTopic} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="new-topic-input" className="block text-xs font-semibold text-fg">
              عنوان الموضوع *
            </label>
            <input
              id="new-topic-input"
              type="text"
              value={newTopicTitle}
              onChange={(e) => setNewTopicTitle(e.target.value)}
              placeholder="مثال: الخوارزميات التكرارية وحساب التعقيد"
              maxLength={200}
              required
              autoFocus
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setTopicFormOpen(false)}>
              إلغاء
            </Button>
            <Button type="submit" loading={topicFormSaving}>
              <Plus size={15} />
              <span>حفظ الموضوع</span>
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Topic Modal */}
      <Modal
        open={Boolean(editingTopic)}
        onOpenChange={(open) => !open && setEditingTopic(null)}
        maxWidth="max-w-md"
        title="تعديل اسم الموضوع"
      >
        <form onSubmit={handleEditTopicSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="edit-topic-input" className="block text-xs font-semibold text-fg">
              عنوان الموضوع *
            </label>
            <input
              id="edit-topic-input"
              type="text"
              value={editTopicTitle}
              onChange={(e) => setEditTopicTitle(e.target.value)}
              required
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditingTopic(null)}>
              إلغاء
            </Button>
            <Button type="submit" loading={editTopicSaving}>
              حفظ التعديل
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Topic Type-to-Confirm */}
      <ConfirmModal
        open={Boolean(deletingTopic)}
        onOpenChange={(open) => !open && setDeletingTopic(null)}
        title="تأكيد حذف الموضوع"
        description={
          deletingTopic?.isParent
            ? `هذا فرع رئيسي يحتوي على ${deletingTopic.childCount} مواضيع فرعية.`
            : 'هل أنت متأكد من رغبتك في حذف هذا الموضوع نهائياً؟'
        }
        warning={
          deletingTopic?.isParent
            ? 'سيؤدي حذفه إلى حذف كامل الشجرة المتفرعة عنه بشكل نهائي.'
            : undefined
        }
        requireMatchText={deletingTopic?.topic?.title || ''}
        confirmLabel="تأكيد الحذف"
        loading={deleteSaving}
        onConfirm={handleDeleteTopicConfirm}
      />

      {/* Complete All Modal */}
      <ConfirmModal
        open={completeAllOpen}
        onOpenChange={setCompleteAllOpen}
        variant="primary"
        title="تأكيد إكمال جميع المواضيع"
        description={`هل أنت متأكد من تحديد جميع مواضيع هذا المساق (${localTopics.length} موضوع) كمكتملة؟`}
        confirmLabel="تأكيد الإكمال"
        loading={completeAllSaving}
        onConfirm={handleCompleteAll}
      />

      {/* Topic Checkpoint & External Resources Modal */}
      <TopicDetailsModal
        open={Boolean(detailsTopic)}
        onOpenChange={(open) => !open && setDetailsTopic(null)}
        topic={detailsTopic}
        onSave={handleSaveTopicDetails}
        saving={detailsSaving}
      />
    </div>
  );
}
