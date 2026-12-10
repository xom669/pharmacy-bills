import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Banknote, Printer, ReceiptIndianRupee, Trash2, UserPlus } from 'lucide-react';
import {
  amountInWords,
  formatInr,
  type Customer,
  type InvoiceRecord,
  type PaymentMode,
  type PharmacySettings,
  type PrintFormat,
} from '@medpulse/shared';
import { db } from '../../db/dexie';
import {
  collectCustomerPayment,
  createCustomerRecord,
  deleteCustomerRecord,
} from '../../db/repositories/posRepository';
import { useToastStore } from '../../stores/useToastStore';
import {
  Button,
  DataGrid,
  Input,
  Modal,
  StatusBadge,
  SummaryCard,
} from '../../components/ui';

interface DuesPageProps {
  settings: PharmacySettings;
  onPrintReceipt: (invoice: InvoiceRecord, format: PrintFormat) => void;
  onAfterSync: () => void;
}

export const DuesPage: React.FC<DuesPageProps> = ({
  settings,
  onPrintReceipt,
  onAfterSync,
}) => {
  const pushToast = useToastStore((s) => s.pushToast);
  const [search, setSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [collectOpen, setCollectOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [payAmountRupees, setPayAmountRupees] = useState('');
  const [payMode, setPayMode] = useState<PaymentMode>('CASH');
  const [payNote, setPayNote] = useState('Cash collection');

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newAddress, setNewAddress] = useState('');
  const [newOpeningDueRupees, setNewOpeningDueRupees] = useState('0');
  const [newNote, setNewNote] = useState('Opening due balance');

  const customers = useLiveQuery(() => db.customers.toArray(), []) ?? [];
  const ledger = useLiveQuery(() => db.customerLedger.toArray(), []) ?? [];

  const customerSummaries = useMemo(() => {
    const now = Date.now();
    const map = new Map<
      string,
      {
        customer: Customer;
        totalDuePaise: number;
        b0_30: number;
        b31_60: number;
        b60Plus: number;
        entries: typeof ledger;
      }
    >();

    for (const c of customers) {
      map.set(c.id, {
        customer: c,
        totalDuePaise: 0,
        b0_30: 0,
        b31_60: 0,
        b60Plus: 0,
        entries: [],
      });
    }

    for (const entry of ledger) {
      const rec = map.get(entry.customerId);
      if (!rec) continue;
      rec.entries.push(entry);
      rec.totalDuePaise += entry.amountPaise;

      if (entry.amountPaise > 0) {
        const ageDays = Math.floor(
          (now - new Date(entry.createdAt).getTime()) / (1000 * 60 * 60 * 24)
        );
        if (ageDays <= 30) rec.b0_30 += entry.amountPaise;
        else if (ageDays <= 60) rec.b31_60 += entry.amountPaise;
        else rec.b60Plus += entry.amountPaise;
      }
    }

    return Array.from(map.values())
      .map((r) => ({
        ...r,
        entries: r.entries.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      }))
      .sort((a, b) => b.totalDuePaise - a.totalDuePaise);
  }, [customers, ledger]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customerSummaries.filter((r) => {
      if (!q) return true;
      return (
        r.customer.name.toLowerCase().includes(q) ||
        r.customer.phone.includes(q)
      );
    });
  }, [customerSummaries, search]);

  const grandTotalDuePaise = useMemo(
    () => customerSummaries.reduce((s, r) => s + Math.max(0, r.totalDuePaise), 0),
    [customerSummaries]
  );

  const selected =
    customerSummaries.find((r) => r.customer.id === selectedCustomerId) ?? null;

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const paise = Math.round(parseFloat(payAmountRupees || '0') * 100);
    if (paise <= 0) {
      pushToast({ kind: 'warning', title: 'Enter a valid collection amount' });
      return;
    }

    const entry = await collectCustomerPayment({
      customerId: selected.customer.id,
      amountPaise: paise,
      paymentMode: payMode,
      note: payNote,
    });
    onAfterSync();
    setCollectOpen(false);
    pushToast({
      kind: 'success',
      title: `Collected ${formatInr(paise)} from ${selected.customer.name}`,
    });

    // Build synthetic receipt InvoiceRecord so user can immediately print via Print Preview
    const receiptInvoice: InvoiceRecord = {
      id: entry.id,
      pharmacyId: settings.pharmacyId,
      counterId: settings.counterId,
      invoiceNo: `RCPT-${entry.id.slice(0, 8).toUpperCase()}`,
      status: 'SAVED',
      createdAt: entry.createdAt,
      createdBy: settings.activeUser.name,
      pharmacySnapshot: settings.profile,
      customerId: selected.customer.id,
      customerName: selected.customer.name,
      customerPhone: selected.customer.phone,
      discountMode: 'PER_ITEM',
      flatDiscountValue: 0,
      isIgst: false,
      paymentMode: payMode,
      paymentSplit: {
        cashPaise: payMode === 'CASH' ? paise : 0,
        upiPaise: payMode === 'UPI' ? paise : 0,
        cardPaise: payMode === 'CARD' ? paise : 0,
        creditPaise: 0,
      },
      cashTenderedPaise: paise,
      changeDuePaise: 0,
      lines: [
        {
          lineId: entry.id,
          itemName: `Due Payment Receipt (${payNote})`,
          composition: `Balance after payment: ${formatInr(Math.max(0, selected.totalDuePaise - paise))}`,
          manufacturer: '-',
          hsnCode: '9997',
          schedule: 'OTC',
          rackLocation: '-',
          batchNo: '-',
          expiryDisplay: '-',
          qtyUnits: 1,
          packSize: 1,
          isLoose: false,
          unitLabel: 'Receipt',
          baseUnitsDeducted: 0,
          unitMrpPaise: paise,
          effectiveUnitMrpPaise: paise,
          ptrPerBaseUnitPaise: 0,
          discountPctBps: 0,
          effectiveDiscountPctBps: 0,
          lineGrossPaise: paise,
          lineDiscountPaise: 0,
          lineNetPaise: paise,
          gstRateBps: 0,
          taxablePaise: paise,
          taxableUnitRatePaise: paise,
          cgstPaise: 0,
          sgstPaise: 0,
          igstPaise: 0,
          totalTaxPaise: 0,
          isCustomCharge: true,
        },
      ],
      grossSubtotalPaise: paise,
      totalDiscountPaise: 0,
      netTaxablePaise: paise,
      totalCgstPaise: 0,
      totalSgstPaise: 0,
      totalIgstPaise: 0,
      totalTaxPaise: 0,
      netBeforeRoundPaise: paise,
      roundOffPaise: 0,
      netPayablePaise: paise,
      totalCogsPaise: 0,
      grossProfitPaise: 0,
      gstSlabs: [],
      amountInWords: amountInWords(paise),
      hasScheduleH: false,
    };

    onPrintReceipt(receiptInvoice, settings.printers.lastUsedFormat);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-on-surface">Customer Dues & Ledger</h1>
          <p className="text-xs text-on-surface-variant">
            Credit sales receivables · Ageing (0–30 / 31–60 / 60+ days) · Payment receipts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="primary"
            icon={<UserPlus className="w-4 h-4" />}
            onClick={() => setAddOpen(true)}
          >
            Add Customer
          </Button>
          <div className="w-64">
            <SummaryCard
              label="Grand Total Outstanding"
              value={formatInr(grandTotalDuePaise)}
              tone={grandTotalDuePaise > 0 ? 'crimson' : 'primary'}
              icon={<ReceiptIndianRupee className="w-5 h-5" />}
            />
          </div>
        </div>
      </div>

      <div className="elevation-1 rounded-xl p-3">
        <Input
          placeholder="Search customer by name or phone number..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-start">
        <div className={selected ? 'xl:col-span-7' : 'xl:col-span-12'}>
          <DataGrid
            rows={filtered}
            getRowKey={(r) => r.customer.id}
            selectedKey={selectedCustomerId}
            onSelectRow={(r) => setSelectedCustomerId(r.customer.id)}
            columns={[
              {
                key: 'name',
                header: 'From Whom',
                render: (r) => (
                  <div>
                    <div className="font-semibold text-on-surface">{r.customer.name}</div>
                    <div className="text-xs font-mono text-on-surface-variant">
                      {r.customer.phone || 'No phone'}
                    </div>
                  </div>
                ),
              },
              {
                key: 'a30',
                header: '0–30d',
                align: 'right',
                render: (r) => (
                  <span className="font-mono text-xs tabular-nums">
                    {formatInr(r.b0_30)}
                  </span>
                ),
              },
              {
                key: 'a60',
                header: '31–60d',
                align: 'right',
                render: (r) => (
                  <span className="font-mono text-xs tabular-nums">
                    {formatInr(r.b31_60)}
                  </span>
                ),
              },
              {
                key: 'a60p',
                header: '60+d',
                align: 'right',
                render: (r) => (
                  <span className="font-mono text-xs tabular-nums text-status-crimson-text">
                    {formatInr(r.b60Plus)}
                  </span>
                ),
              },
              {
                key: 'total',
                header: 'Amount Due',
                align: 'right',
                render: (r) => (
                  <StatusBadge
                    variant={r.totalDuePaise > 0 ? 'expired' : 'in-stock'}
                    label={formatInr(Math.max(0, r.totalDuePaise))}
                  />
                ),
              },
            ]}
          />
        </div>

        {selected && (
          <div className="xl:col-span-5 elevation-1 rounded-xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-on-surface">
                  {selected.customer.name}
                </h3>
                <p className="text-xs font-mono text-on-surface-variant">
                  {selected.customer.phone} · Outstanding:{' '}
                  <strong className="text-status-crimson-text">
                    {formatInr(Math.max(0, selected.totalDuePaise))}
                  </strong>
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Banknote className="w-4 h-4" />}
                  onClick={() => {
                    setPayAmountRupees(
                      String(Math.max(0, selected.totalDuePaise) / 100)
                    );
                    setCollectOpen(true);
                  }}
                >
                  Collect Payment
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={() => setDeleteConfirmOpen(true)}
                  aria-label="Delete Customer"
                >
                  Delete
                </Button>
              </div>
            </div>

            <div className="space-y-2 max-h-[50vh] overflow-y-auto">
              {selected.entries.map((entry) => (
                <div
                  key={entry.id}
                  className="p-2.5 rounded-lg border border-slate-200 bg-white flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-on-surface">
                      {entry.type === 'PAYMENT'
                        ? 'Payment Received'
                        : entry.type === 'RETURN_CREDIT'
                          ? 'Sales Return Credit'
                          : 'Credit Sale'}
                    </div>
                    <div className="text-on-surface-variant">
                      {entry.note} · {new Date(entry.createdAt).toLocaleDateString('en-IN')}
                    </div>
                  </div>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      entry.amountPaise > 0
                        ? 'text-status-crimson-text'
                        : 'text-status-emerald-text'
                    }`}
                  >
                    {entry.amountPaise > 0 ? '+' : '-'}
                    {formatInr(Math.abs(entry.amountPaise))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <Modal
        open={collectOpen}
        onClose={() => setCollectOpen(false)}
        title={`Collect Payment — ${selected?.customer.name ?? ''}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleCollect} className="space-y-3">
          <Input
            label="Amount Received (₹)"
            type="number"
            step="0.01"
            min="1"
            value={payAmountRupees}
            onChange={(e) => setPayAmountRupees(e.target.value)}
            autoFocus
          />
          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              Payment Mode
            </label>
            <select
              value={payMode}
              onChange={(e) => setPayMode(e.target.value as PaymentMode)}
              className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm"
            >
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
            </select>
          </div>
          <Input
            label="Note"
            value={payNote}
            onChange={(e) => setPayNote(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setCollectOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" icon={<Printer className="w-4 h-4" />}>
              Save & Print Receipt
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Customer Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Customer to Dues Ledger"
        maxWidthClass="max-w-md"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newName.trim()) {
              pushToast({ kind: 'error', title: 'Customer name is required' });
              return;
            }
            const duePaise = Math.max(0, Math.round(parseFloat(newOpeningDueRupees || '0') * 100));
            const created = await createCustomerRecord({
              name: newName,
              phone: newPhone,
              address: newAddress,
              openingDuePaise: duePaise,
              note: newNote,
            });
            onAfterSync();
            setSelectedCustomerId(created.id);
            setNewName('');
            setNewPhone('');
            setNewAddress('');
            setNewOpeningDueRupees('0');
            setAddOpen(false);
            pushToast({ kind: 'success', title: `Customer ${created.name} added` });
          }}
          className="space-y-3"
        >
          <Input
            label="Customer Name *"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            autoFocus
          />
          <Input
            label="Phone Number"
            type="tel"
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
          />
          <Input
            label="Address (Optional)"
            value={newAddress}
            onChange={(e) => setNewAddress(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Opening Due (₹)"
              type="number"
              step="0.01"
              min="0"
              value={newOpeningDueRupees}
              onChange={(e) => setNewOpeningDueRupees(e.target.value)}
              className="font-mono"
            />
            <Input
              label="Note"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Customer
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Customer Confirm Modal */}
      <Modal
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="Delete Customer?"
        subtitle={selected?.customer.name}
        maxWidthClass="max-w-sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (!selected) return;
                await deleteCustomerRecord(selected.customer.id);
                setSelectedCustomerId(null);
                setDeleteConfirmOpen(false);
                pushToast({
                  kind: 'info',
                  title: `Removed ${selected.customer.name} from dues`,
                });
              }}
            >
              Delete Customer
            </Button>
          </>
        }
      >
        <p className="text-sm text-on-surface-variant">
          This removes the customer and their ledger entries from the Customer Dues list.
        </p>
      </Modal>
    </div>
  );
};
