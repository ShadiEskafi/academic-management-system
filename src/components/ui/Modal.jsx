import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn.js';

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  className = '',
  maxWidth = 'max-w-lg',
  hideCloseButton = false,
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm data-[state=open]:animate-in" />
        <Dialog.Content
          dir="rtl"
          className={cn(
            'fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-surface p-6 text-fg shadow-[var(--shadow-elevated)] max-h-[90vh] overflow-y-auto focus:outline-none',
            maxWidth,
            className
          )}
        >
          {(title || !hideCloseButton) && (
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                {title && (
                  <Dialog.Title className="text-lg font-bold text-fg m-0 leading-snug">
                    {title}
                  </Dialog.Title>
                )}
                {description && (
                  <Dialog.Description className="mt-1 text-sm text-fg-secondary leading-relaxed">
                    {description}
                  </Dialog.Description>
                )}
              </div>
              {!hideCloseButton && (
                <Dialog.Close
                  aria-label="إغلاق النافذة"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-elevated text-fg-secondary transition-colors hover:border-line-strong hover:text-fg cursor-pointer"
                >
                  <X size={16} />
                </Dialog.Close>
              )}
            </div>
          )}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
