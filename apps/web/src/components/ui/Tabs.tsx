import React from 'react';

export interface TabItem<T extends string> {
  id: T;
  label: string;
  badge?: string | number;
  shortcut?: string;
}

interface TabsProps<T extends string> {
  items: TabItem<T>[];
  activeId: T;
  onChange: (id: T) => void;
  className?: string;
}

export function Tabs<T extends string>({
  items,
  activeId,
  onChange,
  className = '',
}: TabsProps<T>) {
  return (
    <div
      className={`inline-flex items-center gap-1 p-1 rounded-lg bg-surface-container-low border border-slate-200 ${className}`}
      role="tablist"
    >
      {items.map((item) => {
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={`px-3 py-1.5 rounded text-xs font-semibold transition-colors flex items-center gap-1.5 min-h-[36px] ${
              active
                ? 'bg-white text-primary shadow-sm border border-slate-200'
                : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            <span>{item.label}</span>
            {item.badge !== undefined && (
              <span className="px-1.5 py-0.2 rounded-full bg-surface-container text-[10px] font-mono">
                {item.badge}
              </span>
            )}
            {item.shortcut && (
              <kbd className="px-1 py-0.2 rounded bg-slate-100 text-[10px] font-mono text-slate-600">
                {item.shortcut}
              </kbd>
            )}
          </button>
        );
      })}
    </div>
  );
}
