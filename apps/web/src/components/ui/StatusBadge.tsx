import React from 'react';

export type StatusBadgeVariant =
  | 'in-stock'
  | 'near-expiry'
  | 'expired'
  | 'rx-h'
  | 'otc'
  | 'info'
  | 'draft';

interface StatusBadgeProps {
  variant: StatusBadgeVariant;
  label: string;
  showDot?: boolean;
  className?: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  variant,
  label,
  showDot = false,
  className = '',
}) => {
  const styles: Record<StatusBadgeVariant, { box: string; dot: string }> = {
    'in-stock': {
      box: 'bg-status-emerald-bg text-status-emerald-text border-emerald-200 dark:bg-emerald-950/80 dark:text-emerald-200 dark:border-emerald-800',
      dot: 'bg-status-emerald',
    },
    'near-expiry': {
      box: 'bg-status-amber-bg text-status-amber-text border-amber-200 dark:bg-amber-950/80 dark:text-amber-200 dark:border-amber-800',
      dot: 'bg-status-amber',
    },
    expired: {
      box: 'bg-status-crimson-bg text-status-crimson-text border-red-200 dark:bg-red-950/80 dark:text-red-200 dark:border-red-800',
      dot: 'bg-status-crimson',
    },
    'rx-h': {
      box: 'bg-status-violet-bg text-status-violet-text border-violet-200 font-bold dark:bg-violet-950/80 dark:text-violet-200 dark:border-violet-800',
      dot: 'bg-status-violet',
    },
    otc: {
      box: 'bg-surface-container text-on-surface-variant border-outline-variant/50 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
      dot: 'bg-slate-400',
    },
    info: {
      box: 'bg-secondary-fixed/50 text-on-secondary-fixed-variant border-secondary/20 dark:bg-cyan-950/80 dark:text-cyan-200 dark:border-cyan-800',
      dot: 'bg-secondary',
    },
    draft: {
      box: 'bg-primary-fixed text-on-primary-fixed border-primary/20 font-bold dark:bg-teal-950/80 dark:text-teal-200 dark:border-teal-800',
      dot: 'bg-primary',
    },
  };

  const s = styles[variant];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-mono leading-tight whitespace-nowrap ${s.box} ${className}`}
    >
      {showDot && <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${s.dot}`} />}
      <span>{label}</span>
    </span>
  );
};
