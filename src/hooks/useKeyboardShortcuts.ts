import { useEffect, RefObject } from 'react';
import { isDialogOpen } from '@/utils/dialog';

interface KeyboardShortcutsOptions {
  onOpenNewPatient?: () => void;
  onFocusSearch?: () => void;
  onOpenSettings?: () => void;
  onSelectTab?: (tab: 'opd' | 'analytics' | 'patients' | 'medicines') => void;
  searchInputRef?: RefObject<HTMLInputElement | null>;
}

/**
 * Global keyboard shortcuts hook for clinical rapid-entry workflow.
 * Separation of concerns: isolates event listener lifecycle from UI rendering.
 */
export function useKeyboardShortcuts({
  onOpenNewPatient,
  onFocusSearch,
  onOpenSettings,
  onSelectTab,
  searchInputRef,
}: KeyboardShortcutsOptions) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isDialogOpen()) {
        // Popups stay in charge until closed; still block browser F-key actions.
        if (/^F[1-47]$/.test(e.key)) e.preventDefault();
        return;
      }
      const targetTag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      const isInputFocused =
        targetTag === 'input' || targetTag === 'textarea' || targetTag === 'select';

      // ?: Open Keyboard Shortcuts Cheat Sheet & Settings
      if ((e.key === '?' || (e.shiftKey && e.key === '/')) && !isInputFocused) {
        e.preventDefault();
        onOpenSettings?.();
        return;
      }

      // F1: Switch to OPD Workspace
      if (e.key === 'F1') {
        e.preventDefault();
        onSelectTab?.('opd');
        return;
      }

      // F2: Open New Patient Registration Walk-in Drawer
      if (e.key === 'F2') {
        e.preventDefault();
        onOpenNewPatient?.();
        return;
      }

      // F3: Switch to Daily Register
      if (e.key === 'F3') {
        e.preventDefault();
        onSelectTab?.('analytics');
        return;
      }

      // F4: Switch to Patients Archive
      if (e.key === 'F4') {
        e.preventDefault();
        onSelectTab?.('patients');
        return;
      }

      // F7: Switch to Medicines Reference
      if (e.key === 'F7') {
        e.preventDefault();
        onSelectTab?.('medicines');
        return;
      }

      // Alt + S or '/' (when not already typing): Focus Search Bar
      if (
        (e.altKey && (e.key === 's' || e.key === 'S')) ||
        (!isInputFocused && e.key === '/')
      ) {
        e.preventDefault();
        if (onFocusSearch) {
          onFocusSearch();
        } else if (searchInputRef?.current) {
          searchInputRef.current.focus();
          searchInputRef.current.select();
        }
        return;
      }

    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onOpenNewPatient, onFocusSearch, onOpenSettings, onSelectTab, searchInputRef]);
}
