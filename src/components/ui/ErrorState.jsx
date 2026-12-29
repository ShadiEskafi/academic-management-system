import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Card } from './Card.jsx';
import { Button } from './Button.jsx';

export function ErrorState({ title = 'تعذر تحميل البيانات', message = '', onRetry = null }) {
  return (
    <Card className="flex flex-col items-center justify-center px-6 py-12 text-center border-danger/30">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-danger-soft text-danger">
        <AlertTriangle size={28} />
      </div>
      <h3 className="text-base font-bold text-fg mb-1.5">{title}</h3>
      {message && (
        <p className="max-w-md text-sm text-fg-secondary leading-relaxed mb-5">{message}</p>
      )}
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          <RotateCcw size={15} />
          <span>إعادة المحاولة</span>
        </Button>
      )}
    </Card>
  );
}
