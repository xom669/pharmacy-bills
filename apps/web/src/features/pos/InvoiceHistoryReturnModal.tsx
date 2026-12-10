import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Printer, RotateCcw } from 'lucide-react';
import { formatInr, type InvoiceRecord } from '@medpulse/shared';
import { Button, Input, Modal } from '../../components/ui';
import { db } from '../../db/dexie';
import { createSalesReturn } from '../../db/repositories/posRepository';
import { useToastStore } from '../../stores/useToastStore';

interface InvoiceHistoryReturnModalProps {
  open: boolean;
  onClose: () => void;
  onReprint: (invoice: InvoiceRecord) => void;
}

export const InvoiceHistoryReturnModal: React.FC<InvoiceHistoryReturnModalProps> = ({
  open,
  onClose,
  onReprint,
}) => {
  const [search, setSearch] = useState('');
  const [returnTarget, setReturnTarget] = useState<InvoiceRecord | null>(null);
  const [returnQtyMap, setReturnQtyMap] = useState<Record<string, number>>({});
  const [reason, setReason] = useState('Unused / excess quantity');
  const [refundMode, setRefundMode] = useState<'CASH' | 'UPI' | 'LEDGER_ADJUST'>('CASH');
  const pushToast = useToastStore((s) => s.pushToast);

  const invoices = useLiveQuery(
    () => db.invoices.orderBy('createdAt').reverse().limit(100).toArray(),
    [open]
  );

  const filtered = (invoices ?? []).filter((inv) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      inv.invoiceNo.toLowerCase().includes(q) ||
      inv.customerName.toLowerCase().includes(q) ||
      inv.customerPhone.includes(q)
    );
  });

  const handleSubmitReturn = async () => {
    if (!returnTarget) return;
    try {
      const itemsToReturn = Object.entries(returnQtyMap)
        .filter(([, qty]) => qty > 0)
        .map(([lineId, qtyBaseUnitsReturned]) => ({ lineId, qtyBaseUnitsReturned }));
      const cn = await createSalesReturn({
        originalInvoice: returnTarget,
        reason,
        refundMode,
        itemsToReturn,
      });
      pushToast({
        kind: 'success',
        title: `Credit Note ${cn.creditNoteNo} issued`,
        description: `Refund ${formatInr(cn.totalRefundPaise)} restocked to batch`,
      });
      setReturnTarget(null);
      setReturnQtyMap({});
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Return failed',
        description: err instanceof Error ? err.message : 'Unable to process return',
      });
    }
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        setReturnTarget(null);
        onClose();
      }}
      title={returnTarget ? `Sales Return — ${returnTarget.invoiceNo}` : 'Saved Invoices & Returns'}
      subtitle={
        returnTarget
          ? 'Saved invoices are immutable. Returns create a Credit Note and restock batches.'
          : 'Reprint duplicate tax invoices or issue a sales return / credit note.'
      }
      maxWidthClass="max-w-3xl"
    >
      {returnTarget ? (
        <div className="space-y-4">
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
            {returnTarget.lines
              .filter((l) => !l.isCustomCharge)
              .map((l) => (
                <div
                  key={l.lineId}
                  className="p-3 bg-white flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-sm font-semibold">{l.itemName}</div>
                    <div className="text-xs text-on-surface-variant font-mono">
                      Batch {l.batchNo} · Billed {l.baseUnitsDeducted} base units · Net{' '}
                      {formatInr(l.lineNetPaise)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-on-surface-variant">Return units:</label>
                    <input
                      type="number"
                      min={0}
                      max={l.baseUnitsDeducted}
                      value={returnQtyMap[l.lineId] ?? 0}
                      onChange={(e) =>
                        setReturnQtyMap((m) => ({
                          ...m,
                          [l.lineId]: Math.max(
                            0,
                            Math.min(l.baseUnitsDeducted, Number(e.target.value))
                          ),
                        }))
                      }
                      className="w-20 h-9 border border-slate-300 rounded px-2 text-right font-mono text-sm"
                    />
                  </div>
                </div>
              ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Return Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Refund Mode
              </label>
              <select
                value={refundMode}
                onChange={(e) => setRefundMode(e.target.value as 'CASH' | 'UPI' | 'LEDGER_ADJUST')}
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm"
              >
                <option value="CASH">Cash Refund</option>
                <option value="UPI">UPI Refund</option>
                <option value="LEDGER_ADJUST">Adjust Customer Ledger</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReturnTarget(null)}>
              Back
            </Button>
            <Button variant="primary" onClick={handleSubmitReturn}>
              Confirm Credit Note
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <Input
            placeholder="Search by Invoice No, Customer Name, or Phone…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg max-h-[55vh] overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-sm text-on-surface-variant">
                No saved invoices yet.
              </div>
            ) : (
              filtered.map((inv) => (
                <div
                  key={inv.id}
                  className="p-3 bg-white flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-mono text-sm font-bold text-primary">{inv.invoiceNo}</div>
                    <div className="text-xs text-on-surface-variant">
                      {inv.customerName} {inv.customerPhone ? `(${inv.customerPhone})` : ''} ·{' '}
                      {new Date(inv.createdAt).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm mr-2">
                      {formatInr(inv.netPayablePaise)}
                    </span>
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Printer className="w-3.5 h-3.5" />}
                      onClick={() => {
                        onReprint(inv);
                        onClose();
                      }}
                    >
                      Reprint
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      icon={<RotateCcw className="w-3.5 h-3.5" />}
                      onClick={() => {
                        setReturnTarget(inv);
                        setReturnQtyMap({});
                      }}
                    >
                      Return
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </Modal>
  );
};
