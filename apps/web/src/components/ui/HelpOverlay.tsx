import React from 'react';
import { Modal } from './Modal';
import { ShortcutBadge } from './ShortcutBadge';

interface HelpOverlayProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS: Array<{ keys: string; action: string }> = [
  { keys: 'F1', action: 'Sales (Invoice POS)' },
  { keys: 'F2', action: 'Focus Scan / Medicine Search (everywhere)' },
  { keys: 'F3', action: 'Items / Stock' },
  { keys: 'F4', action: 'Customer Dues' },
  { keys: 'F5', action: 'Reports & Analytics' },
  { keys: 'F6', action: 'Expenses' },
  { keys: 'F7', action: 'Hold / Recall Bill' },
  { keys: 'F8', action: 'Save & Print — 80 mm Thermal' },
  { keys: 'F9', action: 'Save & Print — A4 Portrait' },
  { keys: 'Shift + F9', action: 'Save & Print — A5 Landscape' },
  { keys: 'Ctrl + P', action: 'Print Preview (last-used format, draft or saved)' },
  { keys: 'F10', action: 'Settings & Hardware' },
  { keys: 'Ins', action: 'Add custom charge row' },
  { keys: 'Del', action: 'Void selected row' },
  { keys: 'Esc', action: 'Void bill (with confirm) / Close modal' },
  { keys: '↑ ↓ Enter', action: 'Navigate & confirm rows / autocomplete' },
];

export const HelpOverlay: React.FC<HelpOverlayProps> = ({ open, onClose }) => {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Keyboard Shortcuts Reference"
      subtitle="F-keys and Ctrl combinations work everywhere, including inside inputs."
      maxWidthClass="max-w-xl"
    >
      <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
        {SHORTCUTS.map((s) => (
          <div
            key={s.keys}
            className="flex items-center justify-between px-3 py-2 bg-white odd:bg-slate-50/60"
          >
            <span className="text-sm text-on-surface">{s.action}</span>
            <ShortcutBadge keys={s.keys} variant="dark" />
          </div>
        ))}
      </div>
    </Modal>
  );
};
