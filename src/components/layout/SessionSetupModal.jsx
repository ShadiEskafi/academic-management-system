import { useState, useMemo } from 'react';
import { Play } from 'lucide-react';
import { Modal } from '../ui/Modal.jsx';
import { Button } from '../ui/Button.jsx';
import { flattenTopicTree } from '../../utils/courseProgress.js';
import { useAuth } from '../../context/AuthContext.jsx';

function SessionSetupForm({ flatTopics, currentTopicId, defaultDurationMinutes, onClose, onStart }) {
  const defaultTopicId = useMemo(() => {
    if (currentTopicId && flatTopics.some((t) => t.id === currentTopicId)) {
      return currentTopicId;
    }
    const firstLeaf = flatTopics.find((t) => t.isLeaf) || flatTopics[0];
    return firstLeaf?.id || '';
  }, [currentTopicId, flatTopics]);

  const [selectedTopicId, setSelectedTopicId] = useState(defaultTopicId);
  const [durationMinutes, setDurationMinutes] = useState(defaultDurationMinutes);

  function handleSubmit(e) {
    e.preventDefault();
    const chosen = flatTopics.find((t) => t.id === selectedTopicId);
    onClose();
    onStart?.({
      topicId: chosen?.id || null,
      topicTitle: chosen?.title || 'موضوع عام',
      durationMinutes: Number(durationMinutes) || 0,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="setup-topic" className="block text-xs font-semibold text-fg">
          الموضوع الدراسي
        </label>
        <select
          id="setup-topic"
          value={selectedTopicId}
          onChange={(e) => setSelectedTopicId(e.target.value)}
          className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
        >
          {flatTopics.length === 0 ? (
            <option value="">مذاكرة عامة للمساق</option>
          ) : (
            flatTopics.map((t) => (
              <option key={t.id} value={t.id}>
                {'— '.repeat(t.depth)}
                {t.title}
              </option>
            ))
          )}
        </select>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="setup-duration" className="block text-xs font-semibold text-fg">
          المدة الزمنية المستهدفة
        </label>
        <select
          id="setup-duration"
          value={durationMinutes}
          onChange={(e) => setDurationMinutes(Number(e.target.value))}
          className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
        >
          <option value={25}>25 دقيقة (جلسة بومودورو)</option>
          <option value={45}>45 دقيقة (جلسة دراسة قياسية)</option>
          <option value={60}>60 دقيقة (ساعة كاملة)</option>
          <option value={90}>90 دقيقة (تركيز معمّق)</option>
          <option value={0}>جلسة مفتوحة (بدون حد زمني)</option>
        </select>
      </div>

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose}>
          إلغاء
        </Button>
        <Button type="submit">
          <Play size={15} />
          <span>ابدأ المذاكرة الآن</span>
        </Button>
      </div>
    </form>
  );
}

export function SessionSetupModal({
  open,
  onOpenChange,
  topics = [],
  currentTopicId = null,
  onStart,
}) {
  const { profile } = useAuth();
  const defaultDurationMinutes = profile?.default_session_minutes || 45;
  const flatTopics = useMemo(() => flattenTopicTree(topics), [topics]);

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      maxWidth="max-w-md"
      title="بدء جلسة دراسة مركزة"
      description="حدد الموضوع الأكاديمي (يدعم كل المستويات الفرعية) والمدة المخصصة للتركيز."
    >
      {open && (
        <SessionSetupForm
          key={`${currentTopicId || 'auto'}-${flatTopics.length}-${defaultDurationMinutes}`}
          flatTopics={flatTopics}
          currentTopicId={currentTopicId}
          defaultDurationMinutes={defaultDurationMinutes}
          onClose={() => onOpenChange(false)}
          onStart={onStart}
        />
      )}
    </Modal>
  );
}
