import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Trash2, Wallet } from 'lucide-react';
import {
  expenseFormSchema,
  formatInr,
  type ExpenseCategory,
  type ExpenseRecord,
  type PharmacySettings,
} from '@medpulse/shared';
import { db } from '../../db/dexie';
import { saveExpenseRecord } from '../../db/repositories/posRepository';
import { useToastStore } from '../../stores/useToastStore';
import { Button, DataGrid, Input, Modal, SummaryCard } from '../../components/ui';

interface ExpensesPageProps {
  settings: PharmacySettings;
  onAfterSync: () => void;
}

export const ExpensesPage: React.FC<ExpensesPageProps> = ({ settings, onAfterSync }) => {
  const pushToast = useToastStore((s) => s.pushToast);

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | ExpenseCategory>('ALL');
  const [monthFilter, setMonthFilter] = useState(() => new Date().toISOString().slice(0, 7));
  const [modalOpen, setModalOpen] = useState(false);

  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState<ExpenseCategory>('MISC');
  const [customCategory, setCustomCategory] = useState('');
  const [amountRupees, setAmountRupees] = useState('');
  const [paymentMode, setPaymentMode] = useState<'CASH' | 'UPI' | 'CARD' | 'BANK'>('CASH');
  const [note, setNote] = useState('');

  const expenses = useLiveQuery(() => db.expenses.orderBy('date').reverse().toArray(), []) ?? [];

  const filtered = useMemo(() => {
    return expenses.filter((e) => {
      if (monthFilter && !e.date.startsWith(monthFilter)) return false;
      if (categoryFilter !== 'ALL' && e.category !== categoryFilter) return false;
      return true;
    });
  }, [expenses, monthFilter, categoryFilter]);

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayTotal = useMemo(
    () => expenses.filter((e) => e.date === todayStr).reduce((s, e) => s + e.amountPaise, 0),
    [expenses, todayStr]
  );
  const monthTotal = useMemo(
    () => filtered.reduce((s, e) => s + e.amountPaise, 0),
    [filtered]
  );

  const handleSave = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const parsed = expenseFormSchema.safeParse({
      date,
      category,
      customCategory: category === 'CUSTOM' ? customCategory : undefined,
      amountRupees: parseFloat(amountRupees || '0'),
      paymentMode,
      note,
    });
    if (!parsed.success) {
      pushToast({
        kind: 'error',
        title: 'Invalid expense entry',
        description: parsed.error.issues[0]?.message,
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const rec: ExpenseRecord = {
      id: crypto.randomUUID(),
      pharmacyId: settings.pharmacyId,
      date: parsed.data.date,
      category: parsed.data.category,
      customCategory: parsed.data.customCategory,
      amountPaise: Math.round(parsed.data.amountRupees * 100),
      paymentMode: parsed.data.paymentMode,
      note: parsed.data.note,
      createdAt: nowIso,
      createdBy: settings.activeUser.name,
      updatedAt: nowIso,
    };

    await saveExpenseRecord(rec);
    onAfterSync();
    setAmountRupees('');
    setNote('');
    setModalOpen(false);
    pushToast({ kind: 'success', title: 'Expense recorded' });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-on-surface">Shop Expenses</h1>
          <p className="text-xs text-on-surface-variant">
            Operational expenses feed directly into net profit reports
          </p>
        </div>
        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => setModalOpen(true)}
        >
          Add Expense
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <SummaryCard
          label="Today's Expenses"
          value={formatInr(todayTotal)}
          icon={<Wallet className="w-5 h-5" />}
        />
        <SummaryCard
          label={`Filtered Month (${monthFilter})`}
          value={formatInr(monthTotal)}
          tone="amber"
        />
        <SummaryCard label="Entries Count" value={String(filtered.length)} />
      </div>

      <div className="elevation-1 rounded-xl p-3 flex flex-wrap items-center gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
            Month
          </label>
          <input
            type="month"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="h-9 px-2.5 rounded border border-slate-300 bg-white font-mono text-xs"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
            Category
          </label>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'ALL' | ExpenseCategory)}
            className="h-9 px-2.5 rounded border border-slate-300 bg-white text-xs font-semibold"
          >
            <option value="ALL">All Categories</option>
            <option value="RENT">Rent</option>
            <option value="SALARY">Salary</option>
            <option value="ELECTRICITY">Electricity</option>
            <option value="TRANSPORT">Transport</option>
            <option value="MISC">Misc</option>
            <option value="CUSTOM">Custom</option>
          </select>
        </div>
      </div>

      <DataGrid
        rows={filtered}
        getRowKey={(r) => r.id}
        columns={[
          {
            key: 'date',
            header: 'Date',
            render: (r) => <span className="font-mono text-xs">{r.date}</span>,
          },
          {
            key: 'cat',
            header: 'Category',
            render: (r) => (
              <span className="px-2 py-0.5 rounded bg-surface-container text-xs font-semibold">
                {r.category === 'CUSTOM' ? r.customCategory || 'Custom' : r.category}
              </span>
            ),
          },
          {
            key: 'note',
            header: 'Description / Note',
            render: (r) => <span className="text-sm">{r.note}</span>,
          },
          {
            key: 'mode',
            header: 'Mode',
            align: 'center',
            render: (r) => <span className="font-mono text-xs">{r.paymentMode}</span>,
          },
          {
            key: 'amt',
            header: 'Amount',
            align: 'right',
            render: (r) => (
              <span className="font-mono font-bold tabular-nums">
                {formatInr(r.amountPaise)}
              </span>
            ),
          },
          {
            key: 'del',
            header: 'Action',
            align: 'center',
            render: (r) => (
              <button
                type="button"
                onClick={async () => {
                  await db.expenses.delete(r.id);
                  pushToast({ kind: 'info', title: 'Expense deleted' });
                }}
                className="p-1 rounded text-error hover:bg-error-container"
                aria-label="Delete expense"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            ),
          },
        ]}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add Shop Expense"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSave} className="space-y-3">
          <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm"
              >
                <option value="RENT">Rent</option>
                <option value="SALARY">Salary</option>
                <option value="ELECTRICITY">Electricity</option>
                <option value="TRANSPORT">Transport</option>
                <option value="MISC">Misc</option>
                <option value="CUSTOM">Custom</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Payment Mode
              </label>
              <select
                value={paymentMode}
                onChange={(e) =>
                  setPaymentMode(e.target.value as 'CASH' | 'UPI' | 'CARD' | 'BANK')
                }
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm"
              >
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="BANK">Bank Transfer</option>
              </select>
            </div>
          </div>
          {category === 'CUSTOM' && (
            <Input
              label="Custom Category Name"
              value={customCategory}
              onChange={(e) => setCustomCategory(e.target.value)}
            />
          )}
          <Input
            label="Amount (₹)"
            type="number"
            step="0.01"
            min="1"
            value={amountRupees}
            onChange={(e) => setAmountRupees(e.target.value)}
          />
          <Input
            label="Note / Particulars *"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Expense
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
