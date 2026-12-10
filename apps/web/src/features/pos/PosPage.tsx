import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  Banknote,
  ChevronDown,
  CreditCard,
  History,
  PauseCircle,
  PlusCircle,
  Printer,
  QrCode,
  Receipt,
  ScanBarcode,
  Send,
  ShieldAlert,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import {
  formatInr,
  formatInrNumber,
  type BatchRecord,
  type DiscountMode,
  type InvoiceRecord,
  type ItemMaster,
  type PaymentMode,
  type PharmacySettings,
  type PrintFormat,
} from '@medpulse/shared';
import { db } from '../../db/dexie';
import {
  computeBatchStockMap,
  getBatchExpiryStatus,
  selectDefaultFefoBatch,
  sortBatchesFEFO,
} from '../../db/repositories/inventoryHelpers';
import {
  previewNextInvoiceNumber,
  saveInvoiceTransaction,
} from '../../db/repositories/posRepository';
import {
  buildDraftInvoiceRecord,
  usePosStore,
} from '../../stores/usePosStore';
import { useToastStore } from '../../stores/useToastStore';
import { Button, Modal, ShortcutBadge, StatusBadge } from '../../components/ui';
import { HoldRecallModal } from './HoldRecallModal';
import { CustomChargeModal } from './CustomChargeModal';
import { InvoiceHistoryReturnModal } from './InvoiceHistoryReturnModal';

interface PosPageProps {
  settings: PharmacySettings;
  onOpenPrintPreview: (
    invoice: InvoiceRecord,
    format: PrintFormat,
    options?: { isReprint?: boolean }
  ) => void;
  onAfterSaveSync: () => void;
}

export const PosPage: React.FC<PosPageProps> = ({
  settings,
  onOpenPrintPreview,
  onAfterSaveSync,
}) => {
  const pos = usePosStore();
  const pushToast = useToastStore((s) => s.pushToast);

  const scanInputRef = useRef<HTMLInputElement>(null);
  const qtyRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const discRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const [scanQuery, setScanQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  const [customerSearchOpen, setCustomerSearchOpen] = useState(false);
  const [holdModalOpen, setHoldModalOpen] = useState(false);
  const [customChargeOpen, setCustomChargeOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [voidConfirmOpen, setVoidConfirmOpen] = useState(false);
  const [modeConfirmTarget, setModeConfirmTarget] = useState<DiscountMode | null>(null);
  const [a5MenuOpen, setA5MenuOpen] = useState(false);
  const [flatInputType, setFlatInputType] = useState<'PERCENT' | 'RUPEES'>('PERCENT');
  const [nextInvNoPreview, setNextInvNoPreview] = useState('...');
  const [cashTenderInput, setCashTenderInput] = useState('');
  const [ageInputText, setAgeInputText] = useState('');
  const [genericCounter, setGenericCounter] = useState(() =>
    Math.floor(1000 + Math.random() * 8999)
  );

  // Live queries from Dexie
  const items = useLiveQuery(() => db.items.toArray(), []) ?? [];
  const batches = useLiveQuery(() => db.batches.toArray(), []) ?? [];
  const movements = useLiveQuery(() => db.stockMovements.toArray(), []) ?? [];
  const customers = useLiveQuery(() => db.customers.toArray(), []) ?? [];
  const ledger = useLiveQuery(() => db.customerLedger.toArray(), []) ?? [];
  const heldCount = useLiveQuery(() => db.heldBills.count(), []) ?? 0;

  const batchStockMap = useMemo(() => computeBatchStockMap(movements), [movements]);

  const batchesByItem = useMemo(() => {
    const map = new Map<string, BatchRecord[]>();
    for (const b of batches) {
      const list = map.get(b.itemId) ?? [];
      list.push(b);
      map.set(b.itemId, list);
    }
    return map;
  }, [batches]);

  const maxDiscountBps =
    settings.roleDiscountCapsBps[settings.activeUser.role] ?? 1500;

  const computed = pos.compute();

  // Keep preview invoice number updated every 15s and after saves
  useEffect(() => {
    const refreshInvNo = () => {
      previewNextInvoiceNumber().then(setNextInvNoPreview).catch(() => {});
    };
    refreshInvNo();
    const timer = setInterval(refreshInvNo, 15000);
    return () => clearInterval(timer);
  }, [pos.draftId]);

  // Auto-focus Qty input when a new line is inserted
  useEffect(() => {
    if (pos.focusQtyLineId) {
      const el = qtyRefs.current[pos.focusQtyLineId];
      if (el) {
        el.focus();
        el.select();
      }
      pos.clearFocusQtyFlag();
    }
  }, [pos.focusQtyLineId, pos.lines]);

  // Customer dues lookup
  const customerDueMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const entry of ledger) {
      m.set(entry.customerId, (m.get(entry.customerId) ?? 0) + entry.amountPaise);
    }
    return m;
  }, [ledger]);

  const currentCustomerDuePaise = pos.customerId
    ? Math.max(0, customerDueMap.get(pos.customerId) ?? 0)
    : 0;

  const matchingCustomers = useMemo(() => {
    const q = pos.customerName.trim().toLowerCase();
    if (!q || q === 'walk-in customer') return customers.slice(0, 6);
    return customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q)
      )
      .slice(0, 6);
  }, [customers, pos.customerName]);

  // Medicine search results (name, salt, manufacturer, barcode)
  const searchResults = useMemo(() => {
    const q = scanQuery.trim().toLowerCase();
    if (!q) return [];
    return items
      .filter(
        (item) =>
          item.isActive &&
          (item.name.toLowerCase().includes(q) ||
            item.composition.toLowerCase().includes(q) ||
            item.manufacturer.toLowerCase().includes(q) ||
            item.barcodes.some((bc) => bc.toLowerCase().includes(q)))
      )
      .slice(0, 12)
      .map((item) => {
        const itemBatches = sortBatchesFEFO(
          batchesByItem.get(item.id) ?? [],
          batchStockMap,
          settings.nearExpiryDays
        );
        const fefo = selectDefaultFefoBatch(
          batchesByItem.get(item.id) ?? [],
          batchStockMap,
          settings.nearExpiryDays
        );
        const totalStockUnits = itemBatches.reduce(
          (s, b) => s + (b.expiryStatus !== 'EXPIRED' ? Math.max(0, b.qtyOnHandBaseUnits) : 0),
          0
        );
        return { item, itemBatches, fefo, totalStockUnits };
      });
  }, [items, scanQuery, batchesByItem, batchStockMap, settings.nearExpiryDays]);

  const handleSelectBatch = useCallback(
    (item: ItemMaster, batch: BatchRecord) => {
      const exp = getBatchExpiryStatus(batch.expiryDate, settings.nearExpiryDays);
      if (exp.status === 'EXPIRED') {
        pushToast({
          kind: 'error',
          title: 'Expired batch blocked',
          description: `${item.name} (Batch ${batch.batchNo}) expired on ${batch.expiryDisplay} and cannot be billed.`,
        });
        return;
      }
      const avail = batchStockMap.get(batch.id) ?? 0;
      if (!settings.allowNegativeStock && avail <= 0) {
        pushToast({
          kind: 'error',
          title: 'Out of stock',
          description: `Batch ${batch.batchNo} has 0 units on hand.`,
        });
        return;
      }
      pos.addItemBatchLine(item, batch, maxDiscountBps);
      setScanQuery('');
      setDropdownOpen(false);
      setHighlightedIdx(0);
      setExpandedItemId(null);
    },
    [batchStockMap, maxDiscountBps, pos, pushToast, settings.allowNegativeStock, settings.nearExpiryDays]
  );

  const handleScanKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (searchResults.length > 0) {
        setDropdownOpen(true);
        setHighlightedIdx((i) => Math.min(searchResults.length - 1, i + 1));
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((i) => Math.max(0, i - 1));
      return;
    }
    if (e.key === 'Escape') {
      setDropdownOpen(false);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      // Exact barcode shortcut
      const q = scanQuery.trim().toLowerCase();
      if (!q) return;
      const exactBarcodeMatch = searchResults.find((r) =>
        r.item.barcodes.some((bc) => bc.toLowerCase() === q)
      );
      const target = exactBarcodeMatch ?? searchResults[highlightedIdx] ?? searchResults[0];
      if (!target) {
        pushToast({ kind: 'warning', title: 'No matching medicine found' });
        return;
      }
      if (target.fefo) {
        handleSelectBatch(target.item, target.fefo);
      } else {
        pushToast({
          kind: 'error',
          title: 'No non-expired stock available',
          description: `${target.item.name} has no sellable batch.`,
        });
      }
    }
  };

  const handleSaveAndPrint = useCallback(
    async (format: PrintFormat) => {
      if (pos.lines.length === 0) {
        pushToast({ kind: 'warning', title: 'Cart is empty', description: 'Add at least one medicine to save.' });
        return;
      }

      if (computed.hasScheduleH) {
        const custOk =
          pos.customerName.trim().length > 0 &&
          pos.customerName.trim().toLowerCase() !== 'walk-in customer';
        if (!custOk || !pos.doctorName.trim()) {
          pushToast({
            kind: 'error',
            title: 'Schedule-H Compliance Required',
            description: 'Enter Patient Name (non-walk-in) and Prescribing Doctor before saving.',
          });
          return;
        }
      }

      if (pos.paymentMode === 'CREDIT' && pos.customerName.trim().toLowerCase() === 'walk-in customer') {
        pushToast({
          kind: 'error',
          title: 'Customer Required for Credit Sale',
          description: 'Select or enter customer name & phone to record dues.',
        });
        return;
      }

      if (pos.paymentMode === 'SPLIT') {
        const splitSum =
          pos.paymentSplit.cashPaise +
          pos.paymentSplit.upiPaise +
          pos.paymentSplit.cardPaise +
          pos.paymentSplit.creditPaise;
        if (splitSum !== computed.netPayablePaise) {
          pushToast({
            kind: 'error',
            title: 'Split Payment Mismatch',
            description: `Split total ${formatInr(splitSum)} must equal Net Payable ${formatInr(computed.netPayablePaise)}.`,
          });
          return;
        }
      }

      try {
        const snap = pos.exportSnapshot();
        const draftObj = buildDraftInvoiceRecord(snap, computed, nextInvNoPreview, settings);
        const { invoiceNo: _ignored, status: _ignoredStatus, ...rest } = draftObj;
        const saved = await saveInvoiceTransaction({ invoice: rest });

        pushToast({
          kind: 'success',
          title: `Invoice ${saved.invoiceNo} saved`,
          description: `Net Payable ${formatInr(saved.netPayablePaise)}`,
        });

        pos.resetDraft(settings.defaultIgst);
        setCashTenderInput('');
        onAfterSaveSync();
        onOpenPrintPreview(saved, format, { isReprint: false });
      } catch (err) {
        pushToast({
          kind: 'error',
          title: 'Cannot Save Bill',
          description: err instanceof Error ? err.message : 'Validation failed',
        });
      }
    },
    [computed, nextInvNoPreview, onAfterSaveSync, onOpenPrintPreview, pos, pushToast, settings]
  );

  const handleDraftPreview = useCallback(() => {
    if (pos.lines.length === 0) {
      pushToast({ kind: 'info', title: 'Add items to preview draft invoice' });
      return;
    }
    const snap = pos.exportSnapshot();
    const draft = buildDraftInvoiceRecord(snap, computed, nextInvNoPreview, settings);
    onOpenPrintPreview(draft, settings.printers.lastUsedFormat, { isReprint: false });
  }, [computed, nextInvNoPreview, onOpenPrintPreview, pos, pushToast, settings]);

  // Listen to global POS shortcut events dispatched by App.tsx
  useEffect(() => {
    const onFocusScan = () => {
      scanInputRef.current?.focus();
      scanInputRef.current?.select();
    };
    const onAction = (ev: Event) => {
      const detail = (ev as CustomEvent<{ type: string; format?: PrintFormat }>).detail;
      if (!detail) return;
      if (detail.type === 'HOLD_RECALL') setHoldModalOpen(true);
      if (detail.type === 'CUSTOM_CHARGE') setCustomChargeOpen(true);
      if (detail.type === 'DELETE_ROW' && pos.selectedLineId) {
        pos.removeLine(pos.selectedLineId);
      }
      if (detail.type === 'VOID_BILL' && pos.lines.length > 0) {
        setVoidConfirmOpen(true);
      }
      if (detail.type === 'SAVE_AND_PRINT' && detail.format) {
        void handleSaveAndPrint(detail.format);
      }
      if (detail.type === 'PRINT_PREVIEW') {
        handleDraftPreview();
      }
    };

    window.addEventListener('medpulse:focus-scan', onFocusScan);
    window.addEventListener('medpulse:pos-action', onAction);
    return () => {
      window.removeEventListener('medpulse:focus-scan', onFocusScan);
      window.removeEventListener('medpulse:pos-action', onAction);
    };
  }, [handleDraftPreview, handleSaveAndPrint, pos]);

  const handleRequestDiscountMode = (target: DiscountMode) => {
    if (target === pos.discountMode) return;
    const hasExistingDisc = computed.totalDiscountPaise > 0;
    if (hasExistingDisc) {
      setModeConfirmTarget(target);
      return;
    }
    pos.setDiscountMode(target);
    if (target === 'FLAT_AMOUNT') setFlatInputType('RUPEES');
    if (target === 'FLAT_PERCENT') setFlatInputType('PERCENT');
  };

  const handleWhatsAppShare = () => {
    if (pos.lines.length === 0) {
      pushToast({ kind: 'info', title: 'Add items to share bill summary' });
      return;
    }
    const itemsText = computed.lines
      .map(
        (l, idx) =>
          `${idx + 1}. ${l.itemName} x ${l.qtyUnits} = ${formatInr(l.lineNetPaise)}`
      )
      .join('\n');
    const text = `*${settings.profile.name}*\nInvoice: ${nextInvNoPreview}\nPatient: ${pos.customerName}\n\n${itemsText}\n\n*Net Payable: ${formatInr(computed.netPayablePaise)}*\nThank you!`;
    const phoneDigits = pos.customerPhone.replace(/\D/g, '');
    const waPhone = phoneDigits.length === 10 ? `91${phoneDigits}` : phoneDigits;
    const url = `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const totalUnitsText = useMemo(() => {
    const packs = pos.lines
      .filter((l) => !l.isCustomCharge && !l.isLoose)
      .reduce((s, l) => s + l.qtyUnits, 0);
    return `${packs} Packs (${computed.totalBaseUnits} Base Units)`;
  }, [pos.lines, computed.totalBaseUnits]);

  return (
    <div className="flex flex-col gap-3 pb-24">
      {/* Top Metadata & Fast Medicine Scan */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        {/* Left 8 cols: Invoice Header + Customer + Payment Mode */}
        <div className="xl:col-span-8 elevation-1 rounded-xl p-3.5 flex flex-col gap-3 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-medium text-on-surface-variant">
                <Receipt className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>TAX INVOICE ({pos.paymentMode})</span>
                {pos.isIgst && <StatusBadge variant="info" label="IGST INTER-STATE" />}
              </div>
              <div className="flex flex-wrap items-center gap-2 mt-0.5">
                <span className="font-mono text-sm font-bold text-primary tracking-tight break-all">
                  {nextInvNoPreview}
                </span>
                <StatusBadge variant="draft" label="LIVE DRAFT" />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <div className="flex items-center gap-1 bg-surface-container-low border border-slate-200 p-1 rounded-lg">
                <span className="text-xs font-medium text-on-surface-variant px-1.5">
                  Disc Mode:
                </span>
                <button
                  type="button"
                  onClick={() => handleRequestDiscountMode('PER_ITEM')}
                  className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                    pos.discountMode === 'PER_ITEM'
                      ? 'bg-white text-primary shadow-sm border border-slate-200'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Per-Item (%)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleRequestDiscountMode(
                      flatInputType === 'RUPEES' ? 'FLAT_AMOUNT' : 'FLAT_PERCENT'
                    )
                  }
                  className={`px-2.5 py-1 rounded text-xs font-semibold transition-colors ${
                    pos.discountMode !== 'PER_ITEM'
                      ? 'bg-white text-primary shadow-sm border border-slate-200'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  Flat Bill
                </button>
                {pos.discountMode !== 'PER_ITEM' && (
                  <div className="flex items-center gap-1 ml-1">
                    <select
                      aria-label="Flat discount unit"
                      value={flatInputType}
                      onChange={(e) => {
                        const nextType = e.target.value as 'PERCENT' | 'RUPEES';
                        setFlatInputType(nextType);
                        pos.setDiscountMode(
                          nextType === 'PERCENT' ? 'FLAT_PERCENT' : 'FLAT_AMOUNT'
                        );
                        pos.setFlatDiscountValue(0);
                      }}
                      className="h-7 rounded border border-slate-300 bg-white text-xs px-1 font-mono"
                    >
                      <option value="PERCENT">%</option>
                      <option value="RUPEES">₹</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      aria-label="Flat discount value"
                      value={
                        pos.discountMode === 'FLAT_PERCENT'
                          ? pos.flatDiscountValue / 100
                          : pos.flatDiscountValue / 100
                      }
                      onChange={(e) => {
                        const v = Math.max(0, parseFloat(e.target.value || '0'));
                        if (pos.discountMode === 'FLAT_PERCENT') {
                          const cappedBps = Math.min(maxDiscountBps, Math.round(v * 100));
                          pos.setFlatDiscountValue(cappedBps);
                        } else {
                          pos.setFlatDiscountValue(Math.round(v * 100));
                        }
                      }}
                      className="w-16 h-7 rounded border border-slate-300 bg-white px-1.5 text-right font-mono text-xs font-bold"
                    />
                  </div>
                )}
              </div>

              <span className="px-2 py-1 rounded bg-surface-container-high font-mono text-[11px] font-semibold text-on-surface-variant">
                GSTIN: {settings.profile.gstin}
              </span>
            </div>
          </div>

          {/* Customer, Phone, Age/Sex, Doctor */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <div className="md:col-span-4 relative">
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Patient / Customer Name <span className="text-error">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={pos.customerName}
                  onFocus={() => setCustomerSearchOpen(true)}
                  onBlur={() => setTimeout(() => setCustomerSearchOpen(false), 160)}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.includes('//')) {
                      const nextNum = genericCounter;
                      setGenericCounter((n) => n + 1);
                      pos.setCustomer({
                        customerId: undefined,
                        customerName: `Customer ${nextNum}`,
                      });
                      setCustomerSearchOpen(false);
                      return;
                    }
                    pos.setCustomer({ customerId: undefined, customerName: val });
                  }}
                  placeholder="Walk-in Customer or // for Customer #"
                  className="w-full h-10 px-3 pr-8 rounded border border-slate-300 bg-surface-container-low/60 focus:bg-white text-sm font-medium focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
                <UserCheck className="w-4 h-4 text-primary absolute right-2.5 top-3 pointer-events-none" />
              </div>

              {customerSearchOpen && matchingCustomers.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 elevation-3 rounded-lg z-40 max-h-56 overflow-y-auto divide-y divide-slate-100">
                  <button
                    type="button"
                    onMouseDown={() => {
                      pos.setCustomer({
                        customerId: undefined,
                        customerName: 'Walk-in Customer',
                        customerPhone: '',
                        customerAge: undefined,
                        customerSex: undefined,
                      });
                      setCustomerSearchOpen(false);
                    }}
                    className="w-full px-3 py-2 text-left text-xs font-semibold text-primary hover:bg-slate-50"
                  >
                    Walk-in Customer (Default)
                  </button>
                  {matchingCustomers.map((c) => {
                    const due = customerDueMap.get(c.id) ?? 0;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onMouseDown={() => {
                          pos.setCustomer({
                            customerId: c.id,
                            customerName: c.name,
                            customerPhone: c.phone,
                            customerAge: c.age,
                            customerSex: c.sex,
                          });
                          setCustomerSearchOpen(false);
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-slate-50 flex items-center justify-between gap-2"
                      >
                        <div>
                          <div className="text-xs font-semibold text-on-surface">{c.name}</div>
                          <div className="text-[11px] font-mono text-on-surface-variant">
                            {c.phone}
                          </div>
                        </div>
                        {due > 0 && (
                          <StatusBadge variant="expired" label={`Due ${formatInr(due)}`} />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Phone No
              </label>
              <input
                type="tel"
                value={pos.customerPhone}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.includes('//')) {
                    pos.setCustomer({ customerPhone: 'null' });
                    return;
                  }
                  pos.setCustomer({ customerPhone: val });
                }}
                placeholder="10-digit mobile or //"
                className="w-full h-10 px-3 rounded border border-slate-300 bg-surface-container-low/60 focus:bg-white font-mono text-sm focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Age / Sex (Opt.)
              </label>
              <div className="flex gap-1">
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Age"
                  value={
                    ageInputText === 'null'
                      ? 'null'
                      : pos.customerAge !== undefined
                        ? String(pos.customerAge)
                        : ageInputText
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.includes('//')) {
                      setAgeInputText('null');
                      pos.setCustomer({ customerAge: undefined });
                      return;
                    }
                    const digitsOnly = val.replace(/\D/g, '').slice(0, 3);
                    setAgeInputText(digitsOnly);
                    pos.setCustomer({
                      customerAge: digitsOnly ? Number(digitsOnly) : undefined,
                    });
                  }}
                  className="w-1/2 h-10 px-2 rounded border border-slate-300 bg-surface-container-low/60 focus:bg-white font-mono text-sm text-center focus:outline-none focus:border-primary"
                />
                <select
                  aria-label="Sex"
                  value={pos.customerSex ?? ''}
                  onChange={(e) =>
                    pos.setCustomer({
                      customerSex: (e.target.value || undefined) as 'M' | 'F' | 'O' | undefined,
                    })
                  }
                  className="w-1/2 h-10 px-1 rounded border border-slate-300 bg-surface-container-low/60 focus:bg-white text-xs font-semibold focus:outline-none focus:border-primary"
                >
                  <option value="">-</option>
                  <option value="M">M</option>
                  <option value="F">F</option>
                  <option value="O">O</option>
                </select>
              </div>
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Prescribing Doctor{' '}
                {computed.hasScheduleH && (
                  <span className="text-status-violet-text font-bold">(Required Rx-H)</span>
                )}
              </label>
              <input
                type="text"
                value={pos.doctorName}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.includes('//')) {
                    pos.setDoctorName('Generic');
                    return;
                  }
                  pos.setDoctorName(val);
                }}
                placeholder="Dr. Name or // for Generic"
                className={`w-full h-10 px-3 rounded border text-sm focus:outline-none focus:ring-2 ${
                  computed.hasScheduleH && !pos.doctorName.trim()
                    ? 'border-status-violet bg-status-violet-bg/40 focus:ring-status-violet/20'
                    : 'border-slate-300 bg-surface-container-low/60 focus:bg-white focus:border-primary focus:ring-primary/20'
                }`}
              />
            </div>
          </div>
          <div className="text-[11px] text-on-surface-variant -mt-1">
            Quick shortcut: type <code className="font-mono bg-surface-container px-1 rounded">//</code> in Name → <span className="font-semibold">Customer #</span>, Phone/Age → <span className="font-mono">null</span>, Doctor → <span className="font-semibold">Generic</span>.
          </div>

          {/* Payment Chips + Prev Due */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-on-surface-variant mr-1">Payment:</span>
              {(
                [
                  { mode: 'CASH', label: 'Cash', icon: Banknote },
                  { mode: 'UPI', label: 'UPI / QR', icon: QrCode },
                  { mode: 'CARD', label: 'Card', icon: CreditCard },
                  { mode: 'CREDIT', label: 'Credit / Due', icon: AlertTriangle },
                  { mode: 'SPLIT', label: 'Split', icon: Receipt },
                ] as Array<{ mode: PaymentMode; label: string; icon: React.ComponentType<{ className?: string }> }>
              ).map((p) => {
                const Icon = p.icon;
                const active = pos.paymentMode === p.mode;
                const isCredit = p.mode === 'CREDIT';
                return (
                  <button
                    key={p.mode}
                    type="button"
                    onClick={() => pos.setPaymentMode(p.mode)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors min-h-[36px] ${
                      active
                        ? isCredit
                          ? 'bg-status-crimson text-white border-status-crimson'
                          : 'bg-primary text-white border-primary'
                        : 'bg-surface-container-low text-on-surface-variant border-slate-200 hover:bg-surface-container'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{p.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 text-xs">
              <span>
                Prev Balance:{' '}
                <strong
                  className={`font-mono ${
                    currentCustomerDuePaise > 0 ? 'text-status-crimson-text' : 'text-on-surface'
                  }`}
                >
                  {formatInr(currentCustomerDuePaise)}
                </strong>
              </span>
              {settings.enableLoyalty && (
                <span className="text-secondary font-semibold">Loyalty Active</span>
              )}
            </div>
          </div>

          {pos.paymentMode === 'SPLIT' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-lg bg-surface-container-low border border-slate-200">
              {(['cashPaise', 'upiPaise', 'cardPaise', 'creditPaise'] as const).map((field) => (
                <div key={field}>
                  <label className="block text-[11px] font-semibold text-on-surface-variant mb-0.5 uppercase">
                    {field.replace('Paise', '')} (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={pos.paymentSplit[field] / 100}
                    onChange={(e) => {
                      const paise = Math.max(0, Math.round(parseFloat(e.target.value || '0') * 100));
                      pos.setPaymentSplit({ ...pos.paymentSplit, [field]: paise });
                    }}
                    className="w-full h-8 px-2 rounded border border-slate-300 bg-white font-mono text-xs text-right"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right 4 cols: Fast Medicine Scan (UNCLIPPED overflow-visible) */}
        <div className="xl:col-span-4 elevation-1 rounded-xl p-3.5 flex flex-col justify-between relative overflow-visible">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-on-surface">Fast Medicine Scan</h2>
              <p className="text-xs text-on-surface-variant">
                Search brand, salt composition, company, or scan barcode
              </p>
            </div>
            <ShortcutBadge keys="F2" variant="dark" />
          </div>

          <div className="relative my-2.5">
            <div className="relative flex items-center">
              <ScanBarcode className="w-5 h-5 text-primary absolute left-3 pointer-events-none" />
              <input
                ref={scanInputRef}
                data-testid="pos-scan-input"
                type="text"
                value={scanQuery}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setScanQuery(e.target.value);
                  setDropdownOpen(true);
                  setHighlightedIdx(0);
                }}
                onKeyDown={handleScanKeyDown}
                placeholder="Scan Barcode / Type Medicine or Salt..."
                className="w-full h-11 pl-10 pr-20 rounded-lg border border-slate-300 bg-surface-container-low focus:bg-white text-sm font-semibold text-on-surface focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
              <span className="absolute right-2.5 px-1.5 py-0.5 rounded bg-primary text-white font-mono text-[10px] font-bold">
                READY
              </span>
            </div>

            {/* Unclipped Floating Autocomplete */}
            {dropdownOpen && scanQuery.trim().length > 0 && (
              <div
                data-testid="pos-scan-dropdown"
                className="absolute left-0 right-0 top-full mt-1.5 elevation-3 rounded-lg z-40 max-h-96 overflow-y-auto divide-y divide-slate-200"
              >
                {searchResults.length === 0 ? (
                  <div className="p-3 text-xs text-on-surface-variant text-center">
                    No medicines match "{scanQuery}"
                  </div>
                ) : (
                  searchResults.map(({ item, itemBatches, fefo, totalStockUnits }, idx) => {
                    const isHighlighted = idx === highlightedIdx;
                    const isExpanded = expandedItemId === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`p-2.5 transition-colors ${
                          isHighlighted ? 'bg-[#F0FDFA]' : 'bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (fefo) handleSelectBatch(item, fefo);
                              else setExpandedItemId(item.id);
                            }}
                            className="flex-1 text-left min-w-0"
                          >
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-sm font-bold text-on-surface">
                                {item.name}
                              </span>
                              {item.schedule !== 'OTC' && (
                                <StatusBadge variant="rx-h" label={`Rx-${item.schedule}`} />
                              )}
                              <span className="px-1.5 py-0.5 rounded bg-surface-container-high text-[10px] font-mono font-bold text-on-surface-variant">
                                {item.rackLocation}
                              </span>
                            </div>
                            <div className="text-xs text-on-surface-variant truncate mt-0.5">
                              {item.composition} · {item.manufacturer}
                            </div>
                          </button>

                          <div className="text-right shrink-0">
                            <div
                              className={`font-mono text-xs font-bold ${
                                totalStockUnits > 0
                                  ? 'text-status-emerald-text'
                                  : 'text-status-crimson-text'
                              }`}
                            >
                              {totalStockUnits} {item.looseUnitLabel}s
                            </div>
                            <div className="font-mono text-xs text-on-surface">
                              {fefo ? formatInr(fefo.mrpPaise) : 'No Sellable Batch'}
                            </div>
                          </div>
                        </div>

                        <div className="mt-1.5 flex items-center justify-between text-[11px]">
                          <span className="font-mono text-on-surface-variant">
                            {fefo
                              ? `FEFO: ${fefo.batchNo} · Exp ${fefo.expiryDisplay}`
                              : 'All batches expired or empty'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedItemId(isExpanded ? null : item.id)
                            }
                            className="text-secondary font-semibold hover:underline"
                          >
                            {isExpanded
                              ? 'Hide batches'
                              : `All Batches (${itemBatches.length})`}
                          </button>
                        </div>

                        {isExpanded && (
                          <div className="mt-2 space-y-1 border-t border-slate-200 pt-1.5">
                            {itemBatches.map((b) => {
                              const blocked =
                                b.expiryStatus === 'EXPIRED' ||
                                (!settings.allowNegativeStock && b.qtyOnHandBaseUnits <= 0);
                              return (
                                <button
                                  key={b.id}
                                  type="button"
                                  disabled={blocked}
                                  onClick={() => handleSelectBatch(item, b)}
                                  className={`w-full px-2 py-1 rounded border text-left flex items-center justify-between text-xs font-mono ${
                                    blocked
                                      ? 'bg-status-crimson-bg/60 border-red-200 text-status-crimson-text cursor-not-allowed opacity-80'
                                      : 'bg-white border-slate-200 hover:border-primary hover:bg-[#F0FDFA]'
                                  }`}
                                >
                                  <span>
                                    {b.batchNo} · Exp {b.expiryDisplay}
                                    {b.expiryStatus === 'EXPIRED'
                                      ? ' (EXPIRED)'
                                      : b.expiryStatus === 'NEAR_EXPIRY'
                                        ? ` (${b.daysLeft}d)`
                                        : ''}
                                  </span>
                                  <span>
                                    Qty: {b.qtyOnHandBaseUnits} · {formatInr(b.mrpPaise)}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span className="text-primary font-medium">FEFO Batch Auto-Select Active</span>
            <span className="font-mono font-semibold">↑ ↓ + [ENTER] to Insert</span>
          </div>
        </div>
      </div>

      {/* Schedule-H compliance alert bar */}
      {computed.hasScheduleH && (
        <div className="px-3.5 py-2 rounded-lg bg-status-violet-bg border border-violet-200 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-status-violet-text font-semibold">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              Schedule-H / H1 / Narcotic item in cart — Patient Name & Prescribing Doctor are mandatory and will be logged to the Schedule-H Register.
            </span>
          </div>
          {pos.doctorName.trim() &&
          pos.customerName.trim().toLowerCase() !== 'walk-in customer' ? (
            <StatusBadge variant="in-stock" label="Rx-H Ready" showDot />
          ) : (
            <StatusBadge variant="rx-h" label="Enter Patient & Doctor" showDot />
          )}
        </div>
      )}

      {/* Main POS Line Items Table */}
      <div className="elevation-1 rounded-xl overflow-hidden flex flex-col">
        <div className="bg-surface-container-low px-4 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-on-surface">
              Billed Medicines ({pos.lines.length} Items)
            </span>
            {computed.hasScheduleH && (
              <StatusBadge variant="rx-h" label="Schedule-H Logged" />
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={<History className="w-3.5 h-3.5" />}
              onClick={() => setHistoryModalOpen(true)}
            >
              History / Return
            </Button>
            <Button
              size="sm"
              variant="secondary"
              shortcut="Ins"
              icon={<PlusCircle className="w-3.5 h-3.5 text-primary" />}
              onClick={() => setCustomChargeOpen(true)}
            >
              Add Custom Charge
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-100 h-9 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-[0.05em] text-slate-600 select-none">
                <th className="px-3 text-center w-10">SL</th>
                <th className="px-3 min-w-[240px]">Description & Composition</th>
                <th className="px-3 text-center w-40">Qty & Unit</th>
                <th className="px-3 text-center w-32">Batch No</th>
                <th className="px-3 text-center min-w-[130px]">Expiry</th>
                <th className="px-3 text-right w-24">MRP (₹)</th>
                <th className="px-3 text-right w-24">Disc %</th>
                <th className="px-3 text-center w-20">GST %</th>
                <th className="px-3 text-right w-24">Taxable</th>
                <th className="px-3 text-right w-28 font-bold text-on-surface">Total (₹)</th>
                <th className="px-2 text-center w-10">✕</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {pos.lines.length === 0 ? (
                <tr>
                  <td colSpan={11} className="px-4 py-10 text-center text-on-surface-variant">
                    Cart is empty. Press <ShortcutBadge keys="F2" variant="dark" /> and scan a barcode or type a medicine name.
                  </td>
                </tr>
              ) : (
                pos.lines.map((draftLine, idx) => {
                  const calcLine = computed.lines[idx]!;
                  const isSelected = pos.selectedLineId === draftLine.lineId;
                  const itemBatches = draftLine.itemId
                    ? sortBatchesFEFO(
                        batchesByItem.get(draftLine.itemId) ?? [],
                        batchStockMap,
                        settings.nearExpiryDays
                      ).filter(
                        (b) =>
                          b.expiryStatus !== 'EXPIRED' &&
                          (settings.allowNegativeStock || b.qtyOnHandBaseUnits > 0)
                      )
                    : [];

                  const expInfo = draftLine.isCustomCharge
                    ? { status: 'OK' as const, daysLeft: 999 }
                    : getBatchExpiryStatus(draftLine.expiryDate, settings.nearExpiryDays);

                  return (
                    <tr
                      key={draftLine.lineId}
                      onClick={() => pos.selectLine(draftLine.lineId)}
                      className={`min-h-[40px] lg:h-11 transition-colors ${
                        isSelected
                          ? 'bg-[#F0FDFA] border-l-[3px] border-l-primary'
                          : idx % 2 === 1
                            ? 'bg-slate-50/70 hover:bg-slate-100'
                            : 'bg-white hover:bg-slate-100'
                      }`}
                    >
                      <td className="px-3 py-2 text-center font-mono text-xs font-bold text-on-surface-variant">
                        {String(idx + 1).padStart(2, '0')}
                      </td>

                      <td className="px-3 py-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-on-surface">
                            {draftLine.itemName}
                          </span>
                          {draftLine.schedule !== 'OTC' && (
                            <StatusBadge variant="rx-h" label="Rx-H" />
                          )}
                          {draftLine.rackLocation !== '-' && (
                            <span className="px-1.5 py-0.5 rounded bg-surface-container text-[10px] font-mono font-semibold text-on-surface-variant whitespace-nowrap">
                              {draftLine.rackLocation}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-on-surface-variant truncate max-w-md">
                          {draftLine.composition}{' '}
                          {draftLine.manufacturer !== '-' ? `(${draftLine.manufacturer})` : ''}
                        </div>
                      </td>

                      <td className="px-3 py-2 text-center">
                        <div className="inline-flex flex-col items-center gap-0.5">
                          <div className="inline-flex items-center gap-1">
                            <input
                              ref={(el) => {
                                qtyRefs.current[draftLine.lineId] = el;
                              }}
                              type="number"
                              min={1}
                              aria-label={`Quantity for ${draftLine.itemName}`}
                              value={draftLine.qtyUnits}
                              onFocus={(e) => e.currentTarget.select()}
                              onChange={(e) =>
                                pos.updateLineQty(draftLine.lineId, Number(e.target.value))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  if (pos.discountMode === 'PER_ITEM') {
                                    const dEl = discRefs.current[draftLine.lineId];
                                    dEl?.focus();
                                    dEl?.select();
                                  } else {
                                    scanInputRef.current?.focus();
                                    scanInputRef.current?.select();
                                  }
                                }
                              }}
                              className="w-14 h-8 px-1.5 rounded border border-slate-300 bg-white font-mono text-sm font-bold text-primary text-center focus:outline-none focus:border-primary"
                            />
                            {!draftLine.isCustomCharge && draftLine.packSize > 1 ? (
                              <button
                                type="button"
                                onClick={() => pos.toggleLineLoose(draftLine.lineId)}
                                title="Toggle Strip / Loose Unit"
                                className="px-2 h-8 rounded border border-slate-300 bg-surface-container-low hover:bg-surface-container text-xs font-medium text-on-surface whitespace-nowrap"
                              >
                                {draftLine.isLoose
                                  ? draftLine.looseUnitLabel
                                  : `${draftLine.packUnitLabel} (${calcLine.baseUnitsDeducted}${draftLine.looseUnitLabel[0]})`}
                              </button>
                            ) : (
                              <span className="text-xs text-on-surface-variant">
                                {draftLine.packUnitLabel}
                              </span>
                            )}
                          </div>
                          {!draftLine.isCustomCharge && draftLine.batchId && (() => {
                            const avail = batchStockMap.get(draftLine.batchId) ?? 0;
                            const overStock = !settings.allowNegativeStock && calcLine.baseUnitsDeducted > avail;
                            return (
                              <span
                                className={`text-[10px] font-mono ${
                                  overStock
                                    ? 'text-status-crimson-text font-bold'
                                    : 'text-on-surface-variant'
                                }`}
                              >
                                {overStock
                                  ? `Only ${avail} ${draftLine.looseUnitLabel}s left`
                                  : `Avail: ${avail} ${draftLine.looseUnitLabel}s`}
                              </span>
                            );
                          })()}
                        </div>
                      </td>

                      <td className="px-3 py-2 text-center">
                        {draftLine.isCustomCharge ? (
                          <span className="font-mono text-xs">-</span>
                        ) : (
                          <select
                            aria-label={`Batch for ${draftLine.itemName}`}
                            value={draftLine.batchId ?? ''}
                            onChange={(e) => {
                              const chosen = itemBatches.find((b) => b.id === e.target.value);
                              if (chosen) {
                                pos.updateLineBatch(
                                  draftLine.lineId,
                                  chosen,
                                  draftLine.packSize
                                );
                              }
                            }}
                            className="h-8 px-1.5 rounded border border-slate-300 bg-white font-mono text-xs font-semibold text-on-surface"
                          >
                            {itemBatches.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.batchNo} ({b.qtyOnHandBaseUnits})
                              </option>
                            ))}
                          </select>
                        )}
                      </td>

                      <td className="px-3 py-2 text-center">
                        {draftLine.isCustomCharge ? (
                          <span className="font-mono text-xs">-</span>
                        ) : expInfo.status === 'NEAR_EXPIRY' ? (
                          <StatusBadge
                            variant="near-expiry"
                            label={`${draftLine.expiryDisplay} (${expInfo.daysLeft}d)`}
                          />
                        ) : (
                          <span className="font-mono text-xs text-on-surface-variant">
                            {draftLine.expiryDisplay}
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-2 text-right font-mono text-xs tabular-nums">
                        {formatInrNumber(calcLine.effectiveUnitMrpPaise)}
                      </td>

                      <td className="px-3 py-2 text-right">
                        {pos.discountMode === 'PER_ITEM' ? (
                          <input
                            ref={(el) => {
                              discRefs.current[draftLine.lineId] = el;
                            }}
                            type="number"
                            min={0}
                            max={maxDiscountBps / 100}
                            step="0.5"
                            aria-label={`Discount for ${draftLine.itemName}`}
                            value={draftLine.discountPctBps / 100}
                            onChange={(e) => {
                              const bps = Math.round(
                                parseFloat(e.target.value || '0') * 100
                              );
                              pos.updateLineDiscount(draftLine.lineId, bps, maxDiscountBps);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                scanInputRef.current?.focus();
                                scanInputRef.current?.select();
                              }
                            }}
                            className="w-16 h-8 px-1.5 rounded border border-slate-300 bg-white font-mono text-xs font-bold text-primary text-right focus:outline-none focus:border-primary"
                          />
                        ) : (
                          <span className="font-mono text-xs text-on-surface-variant">
                            {(calcLine.effectiveDiscountPctBps / 100).toFixed(1)}%
                          </span>
                        )}
                      </td>

                      <td className="px-3 py-2 text-center">
                        <span className="px-1.5 py-0.5 rounded bg-surface-container-high font-mono text-[11px] font-bold text-on-surface-variant">
                          {draftLine.gstRateBps / 100}%
                        </span>
                      </td>

                      <td className="px-3 py-2 text-right font-mono text-xs tabular-nums text-on-surface-variant">
                        {formatInrNumber(calcLine.taxablePaise)}
                      </td>

                      <td className="px-3 py-2 text-right font-mono text-sm font-bold tabular-nums text-on-surface">
                        {formatInrNumber(calcLine.lineNetPaise)}
                      </td>

                      <td className="px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            pos.removeLine(draftLine.lineId);
                          }}
                          className="p-1.5 rounded text-error/70 hover:text-error hover:bg-error-container transition-colors"
                          title="Delete Row [Del]"
                          aria-label={`Remove ${draftLine.itemName}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="px-4 py-2 bg-surface-container-low/70 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
          <div className="flex items-center gap-2">
            <ShortcutBadge keys="F2" />
            <span>Add Item · Click row & press</span>
            <ShortcutBadge keys="DEL" />
            <span>to void selected line</span>
          </div>
          <div className="flex items-center gap-4 font-mono">
            <span>
              Total: <strong className="text-on-surface">{totalUnitsText}</strong>
            </span>
            <span>
              Avg Disc:{' '}
              <strong className="text-primary">
                {(computed.averageDiscountBps / 100).toFixed(1)}%
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Footer Financials & GST Slab Breakup */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3">
        <div className="xl:col-span-7 flex flex-col gap-3">
          {/* Statutory GST Breakup */}
          <div className="elevation-1 rounded-xl p-3.5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-bold text-on-surface">
                Statutory GST Breakup Summary
              </span>
              <span className="text-xs text-on-surface-variant">
                HSN Chapter 30 · Tax-Inclusive MRP
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-container-low text-[11px] font-mono uppercase text-on-surface-variant h-8 border-b border-slate-200">
                    <th className="px-2">GST Slab</th>
                    <th className="px-2 text-right">Taxable (₹)</th>
                    {pos.isIgst ? (
                      <th className="px-2 text-right">IGST (₹)</th>
                    ) : (
                      <>
                        <th className="px-2 text-right">CGST (₹)</th>
                        <th className="px-2 text-right">SGST (₹)</th>
                      </>
                    )}
                    <th className="px-2 text-right font-bold text-on-surface">Total Tax (₹)</th>
                  </tr>
                </thead>
                <tbody className="font-mono text-xs tabular-nums divide-y divide-slate-100">
                  {computed.gstSlabs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={pos.isIgst ? 4 : 5}
                        className="px-2 py-3 text-center text-on-surface-variant font-sans"
                      >
                        No items added yet.
                      </td>
                    </tr>
                  ) : (
                    computed.gstSlabs.map((slab) => (
                      <tr key={slab.gstRateBps}>
                        <td className="px-2 py-1.5 font-bold">GST {slab.gstRatePercent}%</td>
                        <td className="px-2 py-1.5 text-right">
                          {formatInrNumber(slab.taxablePaise)}
                        </td>
                        {pos.isIgst ? (
                          <td className="px-2 py-1.5 text-right">
                            {formatInrNumber(slab.igstPaise)} ({slab.gstRatePercent}%)
                          </td>
                        ) : (
                          <>
                            <td className="px-2 py-1.5 text-right">
                              {formatInrNumber(slab.cgstPaise)} ({slab.gstRatePercent / 2}%)
                            </td>
                            <td className="px-2 py-1.5 text-right">
                              {formatInrNumber(slab.sgstPaise)} ({slab.gstRatePercent / 2}%)
                            </td>
                          </>
                        )}
                        <td className="px-2 py-1.5 text-right font-bold">
                          {formatInrNumber(slab.totalTaxPaise)}
                        </td>
                      </tr>
                    ))
                  )}
                  <tr className="bg-surface-container font-bold text-on-surface">
                    <td className="px-2 py-1.5">Total Taxes</td>
                    <td className="px-2 py-1.5 text-right">
                      {formatInr(computed.netTaxablePaise)}
                    </td>
                    {pos.isIgst ? (
                      <td className="px-2 py-1.5 text-right">
                        {formatInr(computed.totalIgstPaise)}
                      </td>
                    ) : (
                      <>
                        <td className="px-2 py-1.5 text-right">
                          {formatInr(computed.totalCgstPaise)}
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          {formatInr(computed.totalSgstPaise)}
                        </td>
                      </>
                    )}
                    <td className="px-2 py-1.5 text-right text-primary">
                      {formatInr(computed.totalTaxPaise)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Amount in Words + Cash Tendered */}
          <div className="elevation-1 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs text-on-surface-variant font-medium">Amount In Words:</div>
              <div className="text-sm font-bold text-on-surface mt-0.5">
                {computed.amountInWords}
              </div>
            </div>
            <div className="flex items-center gap-4 bg-surface-container-low border border-slate-200 p-2.5 rounded-lg shrink-0">
              <div>
                <label className="block text-[11px] font-medium text-on-surface-variant">
                  Cash Tendered (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={cashTenderInput}
                  placeholder={String(computed.netPayablePaise / 100)}
                  onChange={(e) => {
                    setCashTenderInput(e.target.value);
                    const val = e.target.value.trim();
                    pos.setCashTenderedPaise(
                      val ? Math.round(parseFloat(val) * 100) : undefined
                    );
                  }}
                  className="w-28 h-9 px-2 rounded border border-slate-300 bg-white font-mono text-sm font-bold text-right"
                />
              </div>
              <div className="text-right">
                <div className="text-[11px] font-medium text-on-surface-variant">
                  Change Due
                </div>
                <div className="font-mono text-xl font-bold text-primary tabular-nums">
                  {formatInr(computed.changeDuePaise)}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right 5 cols: Consolidated Payment Summary */}
        <div className="xl:col-span-5 elevation-1 rounded-xl p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <h3 className="text-base font-bold text-on-surface">Payment Summary</h3>
            <span className="px-2 py-0.5 rounded bg-primary-fixed text-on-primary-fixed font-mono text-[11px] font-bold">
              {settings.counterId}
            </span>
          </div>

          <div className="space-y-1.5 text-sm">
            <div className="flex justify-between text-on-surface-variant">
              <span>Items Gross MRP Subtotal:</span>
              <span className="font-mono font-semibold text-on-surface tabular-nums">
                {formatInr(computed.grossSubtotalPaise)}
              </span>
            </div>
            <div className="flex justify-between text-primary font-medium">
              <span>Total Item / Bill Discounts:</span>
              <span className="font-mono font-bold tabular-nums">
                -{formatInr(computed.totalDiscountPaise)}
              </span>
            </div>
            <div className="flex justify-between text-on-surface-variant">
              <span>Net Taxable Value:</span>
              <span className="font-mono font-semibold text-on-surface tabular-nums">
                {formatInr(computed.netTaxablePaise)}
              </span>
            </div>
            {pos.isIgst ? (
              <div className="flex justify-between text-on-surface-variant">
                <span>IGST Total:</span>
                <span className="font-mono font-semibold text-on-surface tabular-nums">
                  +{formatInr(computed.totalIgstPaise)}
                </span>
              </div>
            ) : (
              <>
                <div className="flex justify-between text-on-surface-variant">
                  <span>CGST Total:</span>
                  <span className="font-mono font-semibold text-on-surface tabular-nums">
                    +{formatInr(computed.totalCgstPaise)}
                  </span>
                </div>
                <div className="flex justify-between text-on-surface-variant">
                  <span>SGST Total:</span>
                  <span className="font-mono font-semibold text-on-surface tabular-nums">
                    +{formatInr(computed.totalSgstPaise)}
                  </span>
                </div>
              </>
            )}
            <div className="flex justify-between text-on-surface-variant">
              <span>Round Off Adjust:</span>
              <span className="font-mono font-semibold text-on-surface tabular-nums">
                {computed.roundOffPaise >= 0 ? '+' : '-'}
                {formatInr(Math.abs(computed.roundOffPaise))}
              </span>
            </div>
          </div>

          <div className="bg-surface-container-low border border-slate-200 rounded-xl p-3 flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                Net Payable Amount
              </div>
              <div className="text-xs text-primary font-medium">
                Includes all taxes & discounts
              </div>
            </div>
            <div
              data-testid="pos-net-payable"
              className="font-mono text-2xl font-bold text-primary tabular-nums tracking-tight"
            >
              {formatInr(computed.netPayablePaise)}
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>
              Credit Added to Dues:{' '}
              <strong className="font-mono text-on-surface">
                {formatInr(computed.paymentSplit.creditPaise)}
              </strong>
            </span>
            <button
              type="button"
              onClick={handleDraftPreview}
              className="text-secondary font-semibold hover:underline inline-flex items-center gap-1"
            >
              <Printer className="w-3.5 h-3.5" />
              Draft Preview [Ctrl+P]
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Ergonomic Action Bar */}
      <div className="fixed bottom-0 left-0 lg:left-72 right-0 bg-surface-container-lowest border-t border-slate-200 px-4 py-2.5 z-30 flex flex-wrap items-center justify-between gap-2 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="danger"
            shortcut="Esc"
            icon={<XCircle className="w-4 h-4" />}
            onClick={() => pos.lines.length > 0 && setVoidConfirmOpen(true)}
          >
            Void Bill
          </Button>
          <Button
            variant="secondary"
            shortcut="F7"
            icon={<PauseCircle className="w-4 h-4" />}
            onClick={() => setHoldModalOpen(true)}
          >
            Hold / Recall {heldCount > 0 ? `(${heldCount})` : ''}
          </Button>
          <Button
            variant="secondary"
            icon={<Send className="w-4 h-4 text-primary" />}
            onClick={handleWhatsAppShare}
          >
            WhatsApp
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Split Button for A4 [F9] and A5 [Shift+F9] */}
          <div className="relative inline-flex">
            <Button
              variant="secondary"
              shortcut="F9"
              icon={<Printer className="w-4 h-4" />}
              onClick={() => handleSaveAndPrint('A4_PORTRAIT')}
              className="rounded-r-none border-r-0"
            >
              Save & A4
            </Button>
            <button
              type="button"
              onClick={() => setA5MenuOpen((o) => !o)}
              className="h-10 px-2 rounded-r-lg border border-slate-300 bg-white hover:bg-surface-container-low flex items-center"
              aria-label="More print formats"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
            {a5MenuOpen && (
              <div className="absolute right-0 bottom-full mb-1.5 w-52 elevation-3 rounded-lg py-1 z-50">
                <button
                  type="button"
                  onClick={() => {
                    setA5MenuOpen(false);
                    void handleSaveAndPrint('A5_LANDSCAPE');
                  }}
                  className="w-full px-3 py-2 text-left text-xs font-semibold hover:bg-slate-50 flex items-center justify-between"
                >
                  <span>Save & A5 Landscape</span>
                  <ShortcutBadge keys="Shift+F9" />
                </button>
              </div>
            )}
          </div>

          <Button
            variant="primary"
            size="lg"
            shortcut="F8"
            icon={<Printer className="w-4 h-4" />}
            onClick={() => handleSaveAndPrint('THERMAL_80')}
          >
            Save & Thermal 80mm
          </Button>
        </div>
      </div>

      {/* Supporting Modals */}
      <HoldRecallModal
        open={holdModalOpen}
        onClose={() => setHoldModalOpen(false)}
        hasActiveLines={pos.lines.length > 0}
        onHoldCurrent={async (label) => {
          const snap = pos.exportSnapshot();
          await db.heldBills.put({
            id: crypto.randomUUID(),
            heldAt: new Date().toISOString(),
            label: label || snap.customerName,
            payloadJson: JSON.stringify(snap),
          });
          pos.resetDraft(settings.defaultIgst);
        }}
        onRecallDraft={async (snap, heldId) => {
          pos.loadFromPayload(snap);
          await db.heldBills.delete(heldId);
        }}
      />

      <CustomChargeModal
        open={customChargeOpen}
        onClose={() => setCustomChargeOpen(false)}
        gstSlabsBps={settings.gstSlabsBps}
        onAdd={(name, amt, gst) => pos.addCustomChargeLine(name, amt, gst)}
      />

      <InvoiceHistoryReturnModal
        open={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        onReprint={(inv) =>
          onOpenPrintPreview(inv, settings.printers.lastUsedFormat, { isReprint: true })
        }
      />

      <Modal
        open={voidConfirmOpen}
        onClose={() => setVoidConfirmOpen(false)}
        title="Void Current Draft?"
        subtitle="All items in the active bill will be cleared."
        maxWidthClass="max-w-sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setVoidConfirmOpen(false)}>
              Keep Bill
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                pos.resetDraft(settings.defaultIgst);
                setCashTenderInput('');
                setVoidConfirmOpen(false);
                pushToast({ kind: 'info', title: 'Draft bill cleared' });
              }}
            >
              Void Draft
            </Button>
          </>
        }
      >
        <p className="text-sm text-on-surface-variant">
          This clears {pos.lines.length} line item(s) without deducting any stock.
        </p>
      </Modal>

      <Modal
        open={modeConfirmTarget !== null}
        onClose={() => setModeConfirmTarget(null)}
        title="Switch Discount Mode?"
        subtitle="Per-item and flat bill discounts are mutually exclusive."
        maxWidthClass="max-w-sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setModeConfirmTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (modeConfirmTarget) {
                  pos.setDiscountMode(modeConfirmTarget);
                }
                setModeConfirmTarget(null);
              }}
            >
              Switch & Reset Discounts
            </Button>
          </>
        }
      >
        <p className="text-sm text-on-surface-variant">
          Switching discount modes will reset existing line/bill discounts to 0.
        </p>
      </Modal>
    </div>
  );
};
