import React from 'react';
import { ScanBarcode } from 'lucide-react';
import { ShortcutBadge } from './ShortcutBadge';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  variant?: 'default' | 'barcode';
  rightAdornment?: React.ReactNode;
  leftIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      error,
      variant = 'default',
      rightAdornment,
      leftIcon,
      className = '',
      id,
      ...props
    },
    ref
  ) => {
    const inputId = id ?? React.useId();
    const isBarcode = variant === 'barcode';

    return (
      <div className="w-full">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-on-surface-variant mb-1"
          >
            {label}
          </label>
        )}
        <div className="relative flex items-center">
          {(isBarcode || leftIcon) && (
            <span className="absolute left-3 text-primary pointer-events-none flex items-center">
              {leftIcon ?? <ScanBarcode className="w-4 h-4" />}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            className={`w-full h-10 lg:h-10 min-h-[44px] lg:min-h-[40px] rounded bg-surface-container-lowest border text-sm text-on-surface placeholder:text-slate-400 transition-colors focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 ${
              error ? 'border-error' : 'border-slate-300'
            } ${isBarcode || leftIcon ? 'pl-9' : 'px-3'} ${
              isBarcode || rightAdornment ? 'pr-14' : 'pr-3'
            } ${className}`}
            {...props}
          />
          {(isBarcode || rightAdornment) && (
            <div className="absolute right-2.5 flex items-center gap-1">
              {rightAdornment ?? <ShortcutBadge keys="F2" variant="light" />}
            </div>
          )}
        </div>
        {error && <p className="mt-1 text-xs text-error font-medium">{error}</p>}
      </div>
    );
  }
);
Input.displayName = 'Input';
