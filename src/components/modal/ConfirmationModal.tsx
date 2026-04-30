import React from 'react';
import { Modal } from './Modal';
import { Button } from '../ui';
import { HelpCircle, AlertCircle, Info } from 'lucide-react';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'info' | 'warning' | 'danger';
  children?: React.ReactNode;
}

export function ConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  type = 'info',
  children
}: ConfirmationModalProps) {
  const icons = {
    info: <HelpCircle className="w-8 h-8 text-[var(--color-accent-blue)]" />,
    warning: <AlertCircle className="w-8 h-8 text-amber-500" />,
    danger: <AlertCircle className="w-8 h-8 text-red-500" />
  };

  const colors = {
    info: 'bg-[var(--color-accent-blue)]/10 border-[var(--color-accent-blue)]/20 shadow-[0_0_20px_rgba(59,130,246,0.1)]',
    warning: 'bg-amber-500/10 border-amber-500/20 shadow-[0_0_20px_rgba(245,158,11,0.1)]',
    danger: 'bg-red-500/10 border-red-500/20 shadow-[0_0_20px_rgba(239,68,68,0.1)]'
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} showCloseButton={false} maxWidth="sm">
      <div className="flex flex-col items-center text-center">
        <div className={`p-4 rounded-2xl border mb-6 ${colors[type]}`}>
          {icons[type]}
        </div>

        <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
        <p className="text-sm text-[var(--color-text-secondary)] mb-6 leading-relaxed">
          {description}
        </p>

        {children && (
          <div className="w-full mb-8">
            {children}
          </div>
        )}

        <div className="flex flex-col gap-3 w-full">
          <Button 
            variant={type === 'danger' ? 'danger' : 'primary'} 
            className="w-full py-3"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmText}
          </Button>
          <Button 
            variant="outline" 
            className="w-full py-3 border-white/5 hover:bg-white/5"
            onClick={onClose}
          >
            {cancelText}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
