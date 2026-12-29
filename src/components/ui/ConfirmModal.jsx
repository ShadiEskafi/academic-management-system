import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Modal } from './Modal.jsx';
import { Button } from './Button.jsx';

export function ConfirmModal({
  open,
  onOpenChange,
  title,
  description,
  warning,
  confirmLabel = 'تأكيد',
  cancelLabel = 'إلغاء',
  variant = 'danger',
  requireMatchText = null,
  onConfirm,
  loading = false,
  error = '',
}) {
  const [typedText, setTypedText] = useState('');
  const [prevOpen, setPrevOpen] = useState(open);

  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) setTypedText('');
  }

  const isMatchOk = !requireMatchText || typedText.trim() === requireMatchText.trim();

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title} maxWidth="max-w-md">
      {description && (
        <div className="mb-4 text-sm text-fg-secondary leading-relaxed">{description}</div>
      )}

      {warning && (
        <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger-soft p-3 text-xs text-danger leading-relaxed">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <div>{warning}</div>
        </div>
      )}

      {requireMatchText && (
        <div className="mb-4 space-y-2">
          <label className="block text-xs font-medium text-fg-secondary">
            لتأكيد العملية، اكتب الاسم التالي بدقة:
          </label>
          <div className="rounded-lg border border-line bg-elevated px-3 py-2 text-sm font-semibold text-fg select-all">
            {requireMatchText}
          </div>
          <input
            type="text"
            value={typedText}
            onChange={(e) => setTypedText(e.target.value)}
            placeholder="اكتب الاسم هنا للتأكيد..."
            autoComplete="off"
            className="w-full rounded-xl border border-line bg-canvas px-3 py-2.5 text-sm text-fg placeholder:text-fg-tertiary focus:border-amber focus:outline-none"
          />
        </div>
      )}

      {error && (
        <p className="mb-3 rounded-lg bg-danger-soft px-3 py-2 text-xs text-danger">{error}</p>
      )}

      <div className="flex items-center justify-end gap-2 pt-2">
        <Button
          variant="secondary"
          onClick={() => onOpenChange(false)}
          disabled={loading}
        >
          {cancelLabel}
        </Button>
        <Button
          variant={variant}
          onClick={onConfirm}
          loading={loading}
          disabled={!isMatchOk || loading}
        >
          {loading ? 'جاري التنفيذ...' : confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
