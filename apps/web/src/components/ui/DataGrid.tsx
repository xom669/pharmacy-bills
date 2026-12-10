import React from 'react';

export interface DataGridColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'center' | 'right';
  widthClass?: string;
  render: (row: T, index: number) => React.ReactNode;
}

interface DataGridProps<T> {
  columns: DataGridColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string;
  selectedKey?: string | null;
  onSelectRow?: (row: T) => void;
  emptyMessage?: string;
  className?: string;
}

export function DataGrid<T>({
  columns,
  rows,
  getRowKey,
  selectedKey,
  onSelectRow,
  emptyMessage = 'No records found.',
  className = '',
}: DataGridProps<T>) {
  return (
    <div className={`overflow-x-auto elevation-1 rounded-lg ${className}`}>
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="bg-slate-100 h-9 border-b border-slate-200 select-none">
            {columns.map((col) => {
              const align =
                col.align === 'right'
                  ? 'text-right'
                  : col.align === 'center'
                    ? 'text-center'
                    : 'text-left';
              return (
                <th
                  key={col.key}
                  className={`px-3 text-[11px] font-semibold uppercase tracking-[0.05em] text-slate-600 whitespace-nowrap ${align} ${
                    col.widthClass ?? ''
                  }`}
                >
                  {col.header}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 text-sm">
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="px-4 py-8 text-center text-sm text-on-surface-variant"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row, idx) => {
              const key = getRowKey(row);
              const isSelected = selectedKey === key;
              return (
                <tr
                  key={key}
                  onClick={() => onSelectRow?.(row)}
                  className={`min-h-[40px] lg:h-10 h-12 transition-colors ${
                    onSelectRow ? 'cursor-pointer' : ''
                  } ${
                    isSelected
                      ? 'bg-[#F0FDFA] border-l-[3px] border-l-primary'
                      : idx % 2 === 1
                        ? 'bg-slate-50/70 hover:bg-slate-100'
                        : 'bg-white hover:bg-slate-100'
                  }`}
                >
                  {columns.map((col) => {
                    const align =
                      col.align === 'right'
                        ? 'text-right'
                        : col.align === 'center'
                          ? 'text-center'
                          : 'text-left';
                    return (
                      <td key={col.key} className={`px-3 py-1.5 ${align}`}>
                        {col.render(row, idx)}
                      </td>
                    );
                  })}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
