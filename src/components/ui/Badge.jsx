import { cn } from '../../utils/cn.js';

const BADGE_VARIANTS = {
  neutral: 'bg-elevated text-fg-secondary border-line',
  amber: 'bg-amber-soft text-amber border-line-amber',
  coral: 'bg-coral-soft text-coral border-coral/30',
  emerald: 'bg-emerald-soft text-emerald border-emerald/30',
  info: 'bg-info-soft text-info border-info/30',
  danger: 'bg-danger-soft text-danger border-danger/30',
};

export function Badge({ variant = 'neutral', className = '', children, ...props }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap leading-5',
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.neutral,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}
