import React from 'react';

interface SummaryCardProps {
  label: string;
  value: string;
  sublabel?: string;
  icon?: React.ReactNode;
  tone?: 'default' | 'primary' | 'amber' | 'crimson';
  className?: string;
}

export const SummaryCard: React.FC<SummaryCardProps> = ({
  label,
  value,
  sublabel,
  icon,
  tone = 'default',
  className = '',
}) => {
  const toneValue: Record<NonNullable<SummaryCardProps['tone']>, string> = {
    default: 'text-on-surface',
    primary: 'text-primary',
    amber: 'text-status-amber-text',
    crimson: 'text-status-crimson-text',
  };

  return (
    <div className={`elevation-1 rounded-lg p-3.5 flex items-start justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        <div className="text-xs font-medium text-on-surface-variant truncate">{label}</div>
        <div
          className={`mt-1 text-xl font-bold font-mono tabular-nums tracking-tight ${toneValue[tone]}`}
        >
          {value}
        </div>
        {sublabel && <div className="mt-0.5 text-xs text-slate-500 truncate">{sublabel}</div>}
      </div>
      {icon && (
        <div className="p-2 rounded-lg bg-surface-container-low text-primary shrink-0">{icon}</div>
      )}
    </div>
  );
};
