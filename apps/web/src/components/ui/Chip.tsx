import React from 'react';

interface ChipProps {
  selected?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  variant?: 'primary' | 'danger';
  className?: string;
}

export const Chip: React.FC<ChipProps> = ({
  selected = false,
  onClick,
  children,
  variant = 'primary',
  className = '',
}) => {
  const activeStyle =
    variant === 'danger'
      ? 'bg-status-crimson text-white border-status-crimson'
      : 'bg-primary text-on-primary border-primary';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors min-h-[36px] ${
        selected
          ? activeStyle
          : 'bg-white text-on-surface-variant border-slate-300 hover:bg-slate-50'
      } ${className}`}
    >
      {children}
    </button>
  );
};
