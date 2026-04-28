import React from 'react';
import { Toast } from '../../hooks/useToast';
import { 
  CheckCircle2, 
  XCircle, 
  Info, 
  X 
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ToastContainerProps {
  toasts: Toast[];
  removeToast: (id: string) => void;
}

export function ToastContainer({ toasts, removeToast }: ToastContainerProps) {
  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3 pointer-events-none w-full max-w-sm">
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
    success: <CheckCircle2 className="w-5 h-5 text-emerald-500" />,
    error: <XCircle className="w-5 h-5 text-red-500" />,
    info: <Info className="w-5 h-5 text-blue-500" />
  };

  const borders = {
    success: 'border-emerald-500/20',
    error: 'border-red-500/20',
    info: 'border-blue-500/20'
  };

  const accents = {
    success: 'bg-emerald-500',
    error: 'bg-red-500',
    info: 'bg-blue-500'
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.2, ease: 'easeIn' } }}
      transition={{ 
        type: 'spring', 
        damping: 25, 
        stiffness: 400,
        mass: 0.8
      }}
      className={`pointer-events-auto relative group flex gap-4 p-4 rounded-xl glass-card border-white/10 shadow-[0_12px_40px_-8px_rgba(0,0,0,0.5)] bg-[#111827]/98 backdrop-blur-xl border ${borders[toast.type]}`}
    >
      <div className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 rounded-r-full ${accents[toast.type]}`} />
      
      <div className="flex-shrink-0 mt-0.5">
        {icons[toast.type]}
      </div>
      
      <div className="flex-1 min-w-0">
        <h4 className="text-sm font-bold text-white tracking-tight leading-tight">
          {toast.title}
        </h4>
        {toast.description && (
          <p className="text-xs text-[var(--color-text-dim)] mt-1 leading-relaxed">
            {toast.description}
          </p>
        )}
      </div>

      <button 
        onClick={onRemove}
        className="flex-shrink-0 self-start p-1 rounded-lg hover:bg-white/5 text-[var(--color-text-dim)] hover:text-white transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
    </motion.div>
  );
}
