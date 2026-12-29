import { cn } from '../../utils/cn.js';

export function Card({ className = '', elevated = false, interactive = false, children, ...props }) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-line transition-colors duration-150',
        elevated ? 'bg-elevated' : 'bg-surface',
        interactive && 'cursor-pointer hover:border-line-amber hover:bg-elevated/80',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}
