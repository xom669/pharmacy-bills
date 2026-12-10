import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Info, X } from 'lucide-react';
import { useToastStore, type ToastKind } from '../../stores/useToastStore';

const ICONS: Record<ToastKind, React.ReactNode> = {
  success: <CheckCircle2 className="w-4 h-4 text-status-emerald" />,
  warning: <AlertTriangle className="w-4 h-4 text-status-amber" />,
  error: <XCircle className="w-4 h-4 text-status-crimson" />,
  info: <Info className="w-4 h-4 text-secondary" />,
};

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-16 right-4 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="elevation-3 rounded-lg p-3 flex items-start gap-2.5 pointer-events-auto"
          role="status"
        >
          <span className="mt-0.5 shrink-0">{ICONS[t.kind]}</span>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold text-on-surface">{t.title}</div>
            {t.description && (
              <div className="text-xs text-on-surface-variant mt-0.5">{t.description}</div>
            )}
          </div>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            className="text-slate-400 hover:text-slate-600 p-0.5"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
};
