import { useState } from 'react';
import {
  Bookmark,
  Link2,
  Plus,
  Trash2,
  ExternalLink,
  Video,
  FileText,
  Code2,
  Check,
  X,
} from 'lucide-react';
import { Modal } from '../../components/ui/Modal.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import {
  normalizeSafeExternalUrl,
  detectResourceKind,
  sanitizeTopicResources,
} from '../../utils/sanitize.js';

const CHECKPOINT_PREFIXES = ['صفحة ', 'شريحة ', 'الدقيقة ', 'تمرين '];

const RESOURCE_KIND_META = {
  youtube: { label: 'فيديو', icon: Video, variant: 'coral' },
  drive: { label: 'Drive', icon: FileText, variant: 'info' },
  github: { label: 'GitHub', icon: Code2, variant: 'neutral' },
  pdf: { label: 'PDF', icon: FileText, variant: 'amber' },
  link: { label: 'رابط', icon: ExternalLink, variant: 'neutral' },
};

function TopicDetailsForm({ topic, onClose, onSave, saving }) {
  const [checkpoint, setCheckpoint] = useState(topic.checkpoint_label || '');
  const [resources, setResources] = useState(() => sanitizeTopicResources(topic.resources || []));
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [linkError, setLinkError] = useState('');
  const [saveError, setSaveError] = useState('');

  function handlePrefixClick(prefix) {
    setCheckpoint((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return prefix;
      return trimmed.startsWith(prefix.trim()) ? prev : `${prefix}${trimmed}`;
    });
  }

  function handleAddResource() {
    setLinkError('');
    if (resources.length >= 15) {
      setLinkError('تم الوصول إلى الحد الأقصى (15 رابطاً للموضوع).');
      return;
    }
    const safeUrl = normalizeSafeExternalUrl(newUrl);
    if (!safeUrl) {
      setLinkError('أدخل رابطاً صحيحاً يبدأ بـ https:// أو http:// فقط.');
      return;
    }
    if (resources.some((r) => r.url === safeUrl)) {
      setLinkError('هذا الرابط مضاف مسبقاً.');
      return;
    }
    let fallbackHost = safeUrl;
    try {
      fallbackHost = new URL(safeUrl).hostname.replace(/^www\./, '');
    } catch {}
    const entry = {
      id: `res-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: newTitle.trim().slice(0, 120) || fallbackHost,
      url: safeUrl,
      kind: detectResourceKind(safeUrl),
    };
    setResources((prev) => [...prev, entry]);
    setNewTitle('');
    setNewUrl('');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaveError('');
    const res = await onSave(topic.id, {
      checkpoint_label: checkpoint.trim() || null,
      resources,
    });
    if (res?.error) {
      setSaveError(res.error.message || 'تعذر حفظ تفاصيل الموضوع.');
      return;
    }
    onClose();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Checkpoint Section */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="topic-checkpoint-input" className="inline-flex items-center gap-1.5 text-xs font-bold text-fg">
            <Bookmark size={14} className="text-amber" />
            <span>نقطة التوقف الدقيقة</span>
          </label>
          {checkpoint && (
            <button
              type="button"
              onClick={() => setCheckpoint('')}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-fg-tertiary hover:text-danger cursor-pointer"
            >
              <X size={12} />
              <span>مسح</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CHECKPOINT_PREFIXES.map((prefix) => (
            <button
              key={prefix}
              type="button"
              onClick={() => handlePrefixClick(prefix)}
              className="rounded-lg border border-line bg-elevated/60 px-2.5 py-1 text-[11px] font-semibold text-fg-secondary hover:border-amber hover:text-amber transition-colors cursor-pointer"
            >
              + {prefix.trim()}
            </button>
          ))}
        </div>

        <input
          id="topic-checkpoint-input"
          type="text"
          maxLength={140}
          value={checkpoint}
          onChange={(e) => setCheckpoint(e.target.value)}
          placeholder="مثال: شريحة 42 أو الدقيقة 25:00"
          className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
        />
      </div>

      {/* External Resources Section */}
      <div className="space-y-3 border-t border-line-subtle pt-4">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-fg">
            <Link2 size={14} className="text-amber" />
            <span>روابط المصادر الخارجية</span>
          </span>
          <Badge variant="neutral" className="tabular-nums">
            {resources.length} / 15
          </Badge>
        </div>

        <div className="rounded-xl border border-line bg-elevated/40 p-3 space-y-2.5">
          <input
            type="text"
            maxLength={120}
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="عنوان المصدر (اختياري، مثل: شرح المحاضرة)"
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-xs text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="url"
              dir="ltr"
              value={newUrl}
              onChange={(e) => {
                setNewUrl(e.target.value);
                if (linkError) setLinkError('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddResource();
                }
              }}
              placeholder="https://youtube.com/watch?v=..."
              className="flex-1 rounded-xl border border-line bg-canvas px-3 py-2 text-left text-xs text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none bidi-plaintext"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleAddResource}
              disabled={resources.length >= 15}
            >
              <Plus size={14} />
              <span>إضافة</span>
            </Button>
          </div>
          {linkError && <p className="text-[11px] text-danger">{linkError}</p>}
          <p className="text-[11px] text-fg-tertiary">
            تُقبل فقط الروابط الآمنة التي تبدأ بـ <span className="font-mono bidi-plaintext" dir="ltr">https://</span> أو{' '}
            <span className="font-mono bidi-plaintext" dir="ltr">http://</span> (YouTube، Drive، GitHub، PDF).
          </p>
        </div>

        {resources.length === 0 ? (
          <p className="py-2 text-center text-xs text-fg-tertiary">
            لا توجد روابط مرفقة بهذا الموضوع بعد.
          </p>
        ) : (
          <ul className="max-h-48 space-y-1.5 overflow-y-auto pe-1">
            {resources.map((item) => {
              const meta = RESOURCE_KIND_META[item.kind] || RESOURCE_KIND_META.link;
              const Icon = meta.icon;
              return (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Badge variant={meta.variant} className="shrink-0 gap-1 px-1.5 py-0.5 text-[10px]">
                      <Icon size={11} />
                      <span>{meta.label}</span>
                    </Badge>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="truncate text-xs font-semibold text-fg hover:text-amber transition-colors"
                      title={item.url}
                    >
                      {item.title}
                    </a>
                  </div>
                  <Button
                    type="button"
                    variant="icon"
                    className="h-6 w-6 shrink-0 text-danger hover:bg-danger-soft"
                    aria-label={`حذف الرابط ${item.title}`}
                    onClick={() => setResources((prev) => prev.filter((r) => r.id !== item.id))}
                  >
                    <Trash2 size={12} />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {saveError && <p className="text-xs text-danger">{saveError}</p>}

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          إلغاء
        </Button>
        <Button type="submit" loading={saving}>
          <Check size={15} />
          <span>حفظ التفاصيل</span>
        </Button>
      </div>
    </form>
  );
}

export function TopicDetailsModal({ open, onOpenChange, topic, onSave, saving = false }) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      maxWidth="max-w-lg"
      title="نقطة التوقف ومصادر الموضوع"
      description={topic ? `الموضوع: ${topic.title}` : undefined}
    >
      {open && topic && (
        <TopicDetailsForm
          key={`${topic.id}-${topic.checkpoint_label || ''}-${(topic.resources || []).length}`}
          topic={topic}
          onClose={() => onOpenChange(false)}
          onSave={onSave}
          saving={saving}
        />
      )}
    </Modal>
  );
}
