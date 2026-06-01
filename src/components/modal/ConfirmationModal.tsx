import React from 'react';
import { Modal } from './Modal';
import { Button } from '../ui';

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
  children,
}: ConfirmationModalProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} showCloseButton={false} maxWidth="sm">
      <div className="space-y-4">
        <div className="space-y-1.5">
          <h3 className="text-base font-semibold text-[var(--color-text)] tracking-tight break-words">
            {title}
          </h3>
          <p className="text-sm text-[var(--color-text-muted)] leading-relaxed break-words">
            {description}
          </p>
        </div>

        {children && <div className="py-1">{children}</div>}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={onClose}>
            {cancelText}
          </Button>
          <Button
            variant={type === 'danger' ? 'danger' : 'primary'}
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            {confirmText}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
