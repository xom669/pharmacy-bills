import React from 'react';
import { ShortcutBadge } from './ShortcutBadge';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  shortcut?: string;
  icon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'secondary',
      size = 'md',
      shortcut,
      icon,
      children,
      className = '',
      type = 'button',
      ...props
    },
    ref
  ) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary:
        'bg-primary hover:bg-primary-container text-on-primary border border-primary font-semibold',
      secondary:
        'bg-surface-container-lowest hover:bg-surface-container-low text-on-surface border border-slate-300 font-medium',
      danger:
        'bg-status-crimson-bg hover:bg-red-600 hover:text-white text-status-crimson-text border border-red-200 font-semibold',
      ghost:
        'bg-transparent hover:bg-surface-container text-on-surface-variant hover:text-on-surface border border-transparent font-medium',
    };

    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'h-8 px-2.5 text-xs gap-1.5 rounded',
      md: 'h-10 px-3.5 text-sm gap-2 rounded-lg',
      lg: 'h-12 px-5 text-sm gap-2.5 rounded-lg',
    };

    return (
      <button
        ref={ref}
        type={type}
        className={`inline-flex items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50 disabled:cursor-not-allowed min-h-[44px] lg:min-h-0 ${variants[variant]} ${sizes[size]} ${className}`}
        {...props}
      >
        {icon && <span className="shrink-0 flex items-center">{icon}</span>}
        {children && <span className="truncate">{children}</span>}
        {shortcut && (
          <ShortcutBadge
            keys={shortcut}
            variant={
              variant === 'primary'
                ? 'on-primary'
                : variant === 'danger'
                  ? 'danger'
                  : 'light'
            }
          />
        )}
      </button>
    );
  }
);
Button.displayName = 'Button';
