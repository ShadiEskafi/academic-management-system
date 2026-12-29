import { useState } from 'react';
import { Check } from 'lucide-react';
import { Modal } from '../../components/ui/Modal.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { cn } from '../../utils/cn.js';

function LogAchievementForm({ existingTopics, onClose, onSubmit, loading }) {
  const [mode, setMode] = useState(existingTopics.length > 0 ? 'existing' : 'new');
  const [selectedTopicId, setSelectedTopicId] = useState(existingTopics[0]?.id || '');
  const [newTitle, setNewTitle] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setErrorMsg('');

    if (mode === 'new') {
      if (!newTitle.trim()) {
        setErrorMsg('الرجاء إدخال اسم الموضوع.');
        return;
      }
      const res = await onSubmit({ mode: 'new', title: newTitle.trim() });
      if (res?.error) setErrorMsg(res.error.message || 'فشل حفظ الإنجاز.');
      else onClose();
    } else {
      if (!selectedTopicId) {
        setErrorMsg('الرجاء اختيار موضوع من القائمة.');
        return;
      }
      const res = await onSubmit({ mode: 'existing', topicId: selectedTopicId });
      if (res?.error) setErrorMsg(res.error.message || 'فشل حفظ الإنجاز.');
      else onClose();
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-canvas p-1">
        <button
          type="button"
          onClick={() => setMode('existing')}
          className={cn(
            'rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer',
            mode === 'existing' ? 'bg-elevated text-amber' : 'text-fg-secondary hover:text-fg'
          )}
        >
          من قائمة المواضيع
        </button>
        <button
          type="button"
          onClick={() => setMode('new')}
          className={cn(
            'rounded-lg py-2 text-xs font-semibold transition-colors cursor-pointer',
            mode === 'new' ? 'bg-elevated text-amber' : 'text-fg-secondary hover:text-fg'
          )}
        >
          موضوع جديد
        </button>
      </div>

      {mode === 'new' ? (
        <div className="space-y-1.5">
          <label htmlFor="ach-new-title" className="block text-xs font-semibold text-fg">
            اسم الموضوع المنجز *
          </label>
          <input
            id="ach-new-title"
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="أدخل عنوان الموضوع الذي أنهيته..."
            className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
          />
        </div>
      ) : existingTopics.length === 0 ? (
        <div className="rounded-xl border border-line bg-elevated/40 p-4 text-center text-xs text-fg-secondary">
          لا توجد مواضيع غير مكتملة حالياً في هذا المساق — يمكنك إضافة موضوع جديد مباشرة.
        </div>
      ) : (
        <div className="space-y-1.5">
          <label htmlFor="ach-select" className="block text-xs font-semibold text-fg">
            اختر الموضوع من القائمة *
          </label>
          <select
            id="ach-select"
            value={selectedTopicId}
            onChange={(e) => setSelectedTopicId(e.target.value)}
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg focus:border-amber focus:outline-none"
          >
            {existingTopics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </select>
        </div>
      )}

      {errorMsg && <p className="text-xs text-danger">{errorMsg}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose}>
          إلغاء
        </Button>
        <Button type="submit" loading={loading}>
          <Check size={15} />
          <span>تأكيد الإنجاز</span>
        </Button>
      </div>
    </form>
  );
}

export function LogAchievementModal({ open, onOpenChange, existingTopics = [], onSubmit, loading = false }) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      maxWidth="max-w-md"
      title="سجّل إنجاز جديد"
      description="سجّل إتمام موضوع دراسي لتحديث موضع تقدمك الأكاديمي تلقائياً."
    >
      {open && (
        <LogAchievementForm
          key={existingTopics[0]?.id || 'empty'}
          existingTopics={existingTopics}
          onClose={() => onOpenChange(false)}
          onSubmit={onSubmit}
          loading={loading}
        />
      )}
    </Modal>
  );
}
