import React from 'react';
import { Toast } from '../../hooks/useToast';
import { CheckCircle2, XCircle, Info, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ToastContainerProps {
  toasts: Toast[];
  removeToast: (id: string) => void;
}

export function ToastContainer({ toasts, removeToast }: ToastContainerProps) {
  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 z-[200] flex flex-col gap-2 pointer-events-none max-w-sm md:w-full mx-auto md:mx-0">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onRemove={() => removeToast(toast.id)} />
        ))}
      </AnimatePresence>
    </div>
  );
}

interface ToastItemProps {
  key?: string;
  toast: Toast;
  onRemove: () => void;
}

function ToastItem({ toast, onRemove }: ToastItemProps) {
  const icons = {
    success: <CheckCircle2 className="w-4 h-4 text-[var(--color-success)]" />,
    error: <XCircle className="w-4 h-4 text-[var(--color-danger)]" />,
    info: <Info className="w-4 h-4 text-[var(--color-text-muted)]" />,
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4, transition: { duration: 0.15 } }}
      transition={{ duration: 0.18, ease: [0.32, 0.72, 0, 1] }}
      className="pointer-events-auto flex items-start gap-3 p-3 pr-2 rounded-md bg-[var(--color-surface-2)] border border-[var(--color-border-strong)] shadow-lg"
    >
      <div className="flex-shrink-0 mt-0.5">{icons[toast.type]}</div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-[var(--color-text)] leading-tight">
          {toast.title}
        </p>
        {toast.description && (
          <p className="text-xs text-[var(--color-text-muted)] mt-1 leading-relaxed break-words">
            {toast.description}
          </p>
        )}
      </div>

      <button
        onClick={onRemove}
        className="flex-shrink-0 p-1 -mr-1 rounded hover:bg-[var(--color-surface-1)] text-[var(--color-text-dim)] hover:text-[var(--color-text)] transition-colors"
        aria-label="Dismiss"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </motion.div>
  );
}
