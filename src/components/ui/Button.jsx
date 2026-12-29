import { cn } from '../../utils/cn.js';

const VARIANTS = {
  primary:
    'bg-amber text-on-amber hover:bg-amber-hover active:bg-amber-pressed font-semibold border border-transparent shadow-sm',
  secondary:
    'bg-elevated text-fg hover:bg-subtle border border-line hover:border-line-strong font-medium',
  ghost:
    'bg-transparent text-fg-secondary hover:text-fg hover:bg-elevated/70 border border-transparent font-medium',
  danger:
    'bg-danger-soft text-danger hover:bg-danger hover:text-white border border-danger/30 font-semibold',
  icon:
    'bg-transparent text-fg-secondary hover:text-fg hover:bg-elevated border border-transparent p-0',
};

const SIZES = {
  sm: 'min-h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'min-h-10 px-4 text-sm rounded-xl gap-2',
  lg: 'min-h-12 px-6 text-sm rounded-xl gap-2',
  icon: 'h-8 w-8 rounded-lg',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  loading = false,
  disabled = false,
  children,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap transition-colors duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed select-none',
        VARIANTS[variant] || VARIANTS.primary,
        variant === 'icon' ? SIZES.icon : SIZES[size] || SIZES.md,
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
