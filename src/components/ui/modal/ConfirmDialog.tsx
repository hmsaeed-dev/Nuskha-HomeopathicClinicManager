import React from 'react';
import { type LucideIcon } from 'lucide-react';
import { Modal, ModalBody, ModalButton, ModalError, ModalFooter } from './Modal';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  icon: LucideIcon;
  title: string;
  subtitle?: React.ReactNode;
  message: string;
  confirmLabel: string;
  isBusy?: boolean;
  error?: string | null;
}

/** Asks before something that is hard to undo. Cancel is focused first. */
export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  icon,
  title,
  subtitle,
  message,
  confirmLabel,
  isBusy = false,
  error,
}) => (
  <Modal
    isOpen={isOpen}
    onClose={onClose}
    title={title}
    subtitle={subtitle}
    icon={icon}
    size="sm"
    tone="danger"
    isBusy={isBusy}
  >
    <ModalBody className="gap-4">
      <p className="text-sm leading-relaxed text-content-secondary">{message}</p>
      {error && <ModalError>{error}</ModalError>}
    </ModalBody>
    <ModalFooter>
      <ModalButton data-autofocus disabled={isBusy} onClick={onClose}>
        Cancel
      </ModalButton>
      <ModalButton variant="danger" disabled={isBusy} onClick={onConfirm}>
        {confirmLabel}
      </ModalButton>
    </ModalFooter>
  </Modal>
);
