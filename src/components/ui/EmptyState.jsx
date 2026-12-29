import { Card } from './Card.jsx';

export function EmptyState({ icon, title, description, action = null, className = '' }) {
  return (
    <Card className={`flex flex-col items-center justify-center px-6 py-12 text-center ${className}`}>
      {icon && (
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-elevated text-amber">
          {icon}
        </div>
      )}
      <h3 className="text-base font-bold text-fg mb-1.5">{title}</h3>
      {description && (
        <p className="max-w-md text-sm text-fg-secondary leading-relaxed mb-5">{description}</p>
      )}
      {action}
    </Card>
  );
}
