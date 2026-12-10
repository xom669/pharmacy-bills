import React from 'react';

interface ShortcutBadgeProps {
  keys: string;
  variant?: 'dark' | 'light' | 'on-primary' | 'danger';
  className?: string;
}

export const ShortcutBadge: React.FC<ShortcutBadgeProps> = ({
  keys,
  variant = 'light',
  className = '',
}) => {
  const variantStyles: Record<NonNullable<ShortcutBadgeProps['variant']>, string> = {
    dark: 'bg-inverse-surface text-inverse-on-surface border border-slate-700',
    light: 'bg-surface-container-high text-on-surface-variant border border-outline-variant/60',
    'on-primary': 'bg-white/20 text-on-primary border border-white/20',
    danger: 'bg-status-crimson-bg text-status-crimson-text border border-red-200',
  };

  return (
    <kbd
      className={`inline-flex items-center px-1.5 py-0.5 rounded font-mono text-[11px] font-bold tracking-[0.05em] leading-none uppercase select-none ${variantStyles[variant]} ${className}`}
    >
      {keys}
    </kbd>
  );
};
