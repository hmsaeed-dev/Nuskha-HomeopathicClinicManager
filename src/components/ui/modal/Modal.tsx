'use client';

import React, { useEffect, useEffectEvent, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, type LucideIcon } from 'lucide-react';
import { usePresence } from '@/hooks/usePresence';
import { useBodyScrollLock } from '@/hooks/useBodyScrollLock';

/** Widths follow content; everything else about a popup is shared. */
const SIZE_CLASS = {
  sm: 'max-w-md',
  lg: 'max-w-[904px]',
  xl: 'max-w-258',
} as const;

/** Open popups, oldest first. Only the last one reacts to Escape and Tab. */
const openStack: string[] = [];

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: React.ReactNode;
  icon: LucideIcon;
  size?: keyof typeof SIZE_CLASS;
  tone?: 'brand' | 'danger';
  /** While true the popup cannot be dismissed, so a save result is never missed. */
  isBusy?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * The one popup shell used across Nuskha: overlay, surface, header, close
 * button, motion, scroll lock and keyboard handling. Compose the inside with
 * ModalBody and ModalFooter. Mark the field to focus first with `data-autofocus`.
 */
export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  icon: Icon,
  size = 'lg',
  tone = 'brand',
  isBusy = false,
  className = '',
  children,
}) => {
  const id = useId();
  const surfaceRef = useRef<HTMLDivElement>(null);
  const { isMounted, isVisible } = usePresence(isOpen);
  useBodyScrollLock(isOpen);

  const requestClose = () => {
    if (!isBusy) onClose();
  };
  const onEscape = useEffectEvent(requestClose);

  useEffect(() => {
    if (!isOpen) return;
    const surface = surfaceRef.current;
    const returnFocusTo = document.activeElement as HTMLElement | null;
    openStack.push(id);
    (surface?.querySelector<HTMLElement>('[data-autofocus]') ?? surface)?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (openStack[openStack.length - 1] !== id) return;
      if (event.key === 'Escape') {
        onEscape();
        return;
      }
      if (event.key !== 'Tab' || !surface) return;
      const items = Array.from(surface.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!surface.contains(active)) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && (active === first || active === surface)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      openStack.splice(openStack.indexOf(id), 1);
      // Give focus back, unless the page has already moved it somewhere useful.
      const active = document.activeElement;
      if (!active || active === document.body || surface?.contains(active)) {
        returnFocusTo?.focus({ preventScroll: true });
      }
    };
  }, [isOpen, id]);

  if (!isMounted) return null;

  return createPortal(
    <div
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
      className={`modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 sm:p-6 ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      <div
        ref={surfaceRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        tabIndex={-1}
        className={`modal-surface w-full ${SIZE_CLASS[size]} max-h-full bg-[#fdfcfb] text-content-primary rounded-[20px] shadow-2xl border border-border-subtle flex flex-col overflow-hidden focus:outline-none ${
          isVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
        } ${className}`}
      >
        <header className="shrink-0 px-5 sm:px-8 py-5 flex items-center gap-4 border-b border-border-subtle">
          <div
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-full flex items-center justify-center shrink-0 ${
              tone === 'danger' ? 'bg-rose-100 text-rose-600' : 'bg-[#dcefe9] text-brand-primary-dark'
            }`}
          >
            <Icon className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>
          <div className="flex-1 min-w-0">
            <h2
              id={`${id}-title`}
              className="font-display text-xl sm:text-2xl font-bold leading-tight"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1 text-sm font-medium text-content-primary/75">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={requestClose}
            disabled={isBusy}
            title="Close (Esc)"
            aria-label="Close"
            className="self-start p-2 -mr-2 rounded-lg text-brand-primary-dark hover:bg-brand-surface-subtle transition-colors cursor-pointer disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-primary"
          >
            <X className="w-6 h-6" strokeWidth={1.8} />
          </button>
        </header>
        {children}
      </div>
    </div>,
    document.body
  );
};

/** Scrolling content area. */
export const ModalBody: React.FC<{ className?: string; children: React.ReactNode }> = ({
  className = '',
  children,
}) => (
  <div className={`min-h-0 flex-1 overflow-y-auto px-5 sm:px-8 py-6 flex flex-col gap-6 ${className}`}>
    {children}
  </div>
);

/** Always-visible action bar. Secondary action first, primary action last. */
export const ModalFooter: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <footer className="shrink-0 px-5 sm:px-8 py-4 flex flex-wrap items-center justify-end gap-3 border-t border-border-subtle">
    {children}
  </footer>
);

const BUTTON_CLASS = {
  primary: 'px-7 bg-brand-primary text-white shadow-sm hover:bg-brand-primary-hover',
  danger: 'px-7 bg-rose-600 text-white shadow-sm hover:bg-rose-700',
  secondary:
    'px-6 border border-[#b8c2be] text-content-primary hover:bg-brand-surface-subtle',
} as const;

export const ModalButton: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof BUTTON_CLASS }
> = ({ variant = 'secondary', className = '', type = 'button', ...props }) => (
  <button
    type={type}
    className={`h-12 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-primary ${BUTTON_CLASS[variant]} ${className}`}
    {...props}
  />
);

export const ModalError: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div
    role="alert"
    className="px-4 py-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold"
  >
    {children}
  </div>
);
