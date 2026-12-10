import { useEffect } from 'react';

export interface ShortcutHandlers {
  enabled?: boolean;
  onNavigate: (path: string) => void;
  onFocusScan: () => void;
  onHoldRecall: () => void;
  onSaveThermal: () => void;
  onSaveA4: () => void;
  onSaveA5: () => void;
  onPrintPreview: () => void;
  onAddCustomCharge: () => void;
  onDeleteSelectedRow: () => void;
  onEscapeAction: () => void;
  onToggleHelp: () => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable;
}

export function useGlobalShortcuts(handlers: ShortcutHandlers) {
  useEffect(() => {
    if (handlers.enabled === false) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key;

      // Ctrl + ? (or Ctrl + Shift + /)
      if (e.ctrlKey && (key === '?' || (key === '/' && e.shiftKey))) {
        e.preventDefault();
        handlers.onToggleHelp();
        return;
      }

      // Ctrl + P -> Print Preview (last-used format)
      if (e.ctrlKey && key.toLowerCase() === 'p') {
        e.preventDefault();
        handlers.onPrintPreview();
        return;
      }

      // Function keys work everywhere, including inside inputs
      if (key === 'F1') {
        e.preventDefault();
        handlers.onNavigate('/');
        return;
      }
      if (key === 'F2') {
        e.preventDefault();
        handlers.onFocusScan();
        return;
      }
      if (key === 'F3') {
        e.preventDefault();
        handlers.onNavigate('/stock');
        return;
      }
      if (key === 'F4') {
        e.preventDefault();
        handlers.onNavigate('/dues');
        return;
      }
      if (key === 'F5') {
        e.preventDefault();
        handlers.onNavigate('/reports');
        return;
      }
      if (key === 'F6') {
        e.preventDefault();
        handlers.onNavigate('/expenses');
        return;
      }
      if (key === 'F7') {
        e.preventDefault();
        handlers.onHoldRecall();
        return;
      }
      if (key === 'F8') {
        e.preventDefault();
        handlers.onSaveThermal();
        return;
      }
      if (key === 'F9') {
        e.preventDefault();
        if (e.shiftKey) {
          handlers.onSaveA5();
        } else {
          handlers.onSaveA4();
        }
        return;
      }
      if (key === 'F10') {
        e.preventDefault();
        handlers.onNavigate('/settings');
        return;
      }

      // Non-F-key shortcuts ignore text inputs
      if (isEditableElement(e.target)) {
        if (key === 'Escape') {
          (e.target as HTMLElement).blur();
        }
        return;
      }

      if (key === 'Insert') {
        e.preventDefault();
        handlers.onAddCustomCharge();
        return;
      }

      if (key === 'Delete') {
        e.preventDefault();
        handlers.onDeleteSelectedRow();
        return;
      }

      if (key === 'Escape') {
        e.preventDefault();
        handlers.onEscapeAction();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlers]);
}
