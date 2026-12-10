import React, { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AlertTriangle,
  Ban,
  Download,
  Minus,
  PackagePlus,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  formatInr,
  itemFormSchema,
  type DrugSchedule,
  type ItemMaster,
  type PharmacySettings,
} from '@medpulse/shared';
import { db } from '../../db/dexie';
import {
  computeBatchStockMap,
  formatStockUnitsBreakdown,
  sortBatchesFEFO,
  splitUnitsToPacksAndLoose,
} from '../../db/repositories/inventoryHelpers';
import {
  deleteItemRecord,
  markItemOutOfStock,
  quickAddOrTallyStock,
  recordStockAdjustment,
  saveItemAndOptionalBatch,
  savePurchaseEntry,
  updateItemAndBatch,
} from '../../db/repositories/posRepository';
import { useToastStore } from '../../stores/useToastStore';
import {
  Button,
  Chip,
  DataGrid,
  Input,
  Modal,
  StatusBadge,
  SummaryCard,
} from '../../components/ui';

type StockFilter =
  | 'ALL'
  | 'LOW_STOCK'
  | 'NEAR_30'
  | 'NEAR_60'
  | 'NEAR_90'
  | 'EXPIRED'
  | 'OUT_OF_STOCK';

interface NumericInputProps {
  label?: string;
  value: number;
  onValueChange: (val: number) => void;
  min?: number;
  max?: number;
  step?: string;
  allowDecimal?: boolean;
  className?: string;
  placeholder?: string;
}

const NumericInput: React.FC<NumericInputProps> = ({
  label,
  value,
  onValueChange,
  min = 0,
  max,
  step,
  allowDecimal = false,
  className,
  placeholder,
}) => {
  const [focused, setFocused] = useState(false);
  const [draft, setDraft] = useState(() => (Number.isFinite(value) ? String(value) : '0'));

  const clampNum = (raw: number) => {
    let next = allowDecimal ? raw : Math.round(raw);
    if (!Number.isFinite(next)) next = min;
    next = Math.max(min, next);
    if (max !== undefined) next = Math.min(max, next);
    return next;
  };

  return (
    <Input
      label={label}
      type="number"
      min={min}
      max={max}
      step={step ?? (allowDecimal ? '0.01' : '1')}
      placeholder={placeholder}
      className={className}
      value={focused ? draft : String(Number.isFinite(value) ? value : 0)}
      onFocus={(e) => {
        setFocused(true);
        setDraft(value === 0 ? '' : String(value));
        e.currentTarget.select();
      }}
      onChange={(e) => {
        const raw = e.target.value;
        setDraft(raw);
        if (raw.trim() === '') {
          onValueChange(min);
          return;
        }
        const parsed = allowDecimal ? parseFloat(raw) : parseInt(raw, 10);
        if (Number.isFinite(parsed)) {
          onValueChange(clampNum(parsed));
        }
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = allowDecimal ? parseFloat(draft) : parseInt(draft, 10);
        const clamped = draft.trim() === '' ? min : clampNum(parsed);
        onValueChange(clamped);
        setDraft(String(clamped));
      }}
    />
  );
};

interface StockPageProps {
  settings: PharmacySettings;
}

export const StockPage: React.FC<StockPageProps> = ({ settings }) => {
  const pushToast = useToastStore((s) => s.pushToast);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StockFilter>('ALL');
  const [rackFilter, setRackFilter] = useState('ALL');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [quickTallyOpen, setQuickTallyOpen] = useState(false);
  const [quickTallyForm, setQuickTallyForm] = useState({
    itemId: '',
    mode: 'ADD' as 'ADD' | 'TALLY',
    batchId: '',
    packs: 0,
    looseUnits: 0,
    reason: '',
    newBatchNo: '',
    newExpiryDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    newPtrRupees: 0,
    newMrpRupees: 0,
    newSupplierName: 'Direct Counter Stock-In',
    newPurchaseBillNo: '',
  });

  const [editForm, setEditForm] = useState({
    name: '',
    composition: '',
    manufacturer: '',
    category: 'General',
    rackLocation: '',
    hsnCode: '3004',
    gstRateBps: 1200,
    schedule: 'OTC' as DrugSchedule,
    packSize: 10,
    packUnitLabel: 'Strip',
    looseUnitLabel: 'Tab',
    reorderLevelUnits: 20,
    defaultDiscountBps: 0,
    isRefrigerated: false,
    isNonReturnable: false,
    batchId: '',
    batchNo: '',
    expiryDate: '',
    mrpRupees: 0,
    ptrRupees: 0,
    targetQtyBaseUnits: 0,
  });

  // Item creation form state (includes all master attributes + optional opening batch)
  const createDefaultItemForm = () => ({
    name: '',
    composition: '',
    manufacturer: '',
    category: 'General',
    hsnCode: '3004',
    gstRateBps: 1200,
    schedule: 'OTC' as DrugSchedule,
    packSize: 10,
    packUnitLabel: 'Strip',
    looseUnitLabel: 'Tab',
    barcode: '',
    rackLocation: 'Rack A-1',
    reorderLevelUnits: 30,
    defaultDiscountBps: 0,
    isRefrigerated: false,
    isNonReturnable: false,
    openingBatchNo: '',
    openingExpiryDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
    openingPacks: 0,
    openingLoose: 0,
    openingPtrRupees: 0,
    openingMrpRupees: 0,
    openingSupplierName: 'Opening Stock',
  });
  const [itemForm, setItemForm] = useState(createDefaultItemForm);

  // Purchase stock-in form
  const [supplierName, setSupplierName] = useState('New Bright Medical Agency');
  const [purchaseBillNo, setPurchaseBillNo] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [purchaseLines, setPurchaseLines] = useState<
    Array<{
      itemId: string;
      batchNo: string;
      expiryDate: string;
      qtyPacks: number;
      qtyLoose: number;
      ptrRupees: number;
      mrpRupees: number;
    }>
  >([]);

  // Batch Increase / Reduce + Confirmation modal state
  const [adjustBatchId, setAdjustBatchId] = useState('');
  const [adjustMode, setAdjustMode] = useState<'INCREASE' | 'REDUCE' | 'SET'>('INCREASE');
  const [adjustPacks, setAdjustPacks] = useState(0);
  const [adjustLoose, setAdjustLoose] = useState(0);
  const [adjustReason, setAdjustReason] = useState('Manual batch stock update');
  const [adjustConfirmStep, setAdjustConfirmStep] = useState(false);
  const [adjustNewBatchNo, setAdjustNewBatchNo] = useState('');
  const [adjustNewExpiry, setAdjustNewExpiry] = useState(() =>
    new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10)
  );
  const [adjustNewPtrRupees, setAdjustNewPtrRupees] = useState(0);
  const [adjustNewMrpRupees, setAdjustNewMrpRupees] = useState(0);

  const items = useLiveQuery(() => db.items.toArray(), []) ?? [];
  const batches = useLiveQuery(() => db.batches.toArray(), []) ?? [];
  const movements = useLiveQuery(() => db.stockMovements.toArray(), []) ?? [];

  const batchStockMap = useMemo(() => computeBatchStockMap(movements), [movements]);

  const enrichedItems = useMemo(() => {
    const byItem = new Map<string, typeof batches>();
    for (const b of batches) {
      const arr = byItem.get(b.itemId) ?? [];
      arr.push(b);
      byItem.set(b.itemId, arr);
    }

    return items.map((item) => {
      const sorted = sortBatchesFEFO(
        byItem.get(item.id) ?? [],
        batchStockMap,
        settings.nearExpiryDays
      );
      const sellableUnits = sorted.reduce(
        (s, b) => s + (b.expiryStatus !== 'EXPIRED' ? Math.max(0, b.qtyOnHandBaseUnits) : 0),
        0
      );
      const expiredUnits = sorted.reduce(
        (s, b) => s + (b.expiryStatus === 'EXPIRED' ? Math.max(0, b.qtyOnHandBaseUnits) : 0),
        0
      );
      const minDaysLeft = sorted
        .filter((b) => b.qtyOnHandBaseUnits > 0)
        .reduce((min, b) => Math.min(min, b.daysLeft), 9999);
      const primaryBatch = sorted[0];

      return {
        item,
        batches: sorted,
        sellableUnits,
        expiredUnits,
        minDaysLeft,
        primaryBatch,
      };
    });
  }, [items, batches, batchStockMap, settings.nearExpiryDays]);

  const racks = useMemo(
    () => Array.from(new Set(items.map((i) => i.rackLocation))).sort(),
    [items]
  );

  const stats = useMemo(() => {
    let lowStock = 0;
    let nearExpiry = 0;
    let expired = 0;
    let outOfStock = 0;
    let totalMrpPaise = 0;
    let totalPtrPaise = 0;
    for (const e of enrichedItems) {
      if (e.sellableUnits <= 0) outOfStock++;
      else if (e.sellableUnits <= e.item.reorderLevelUnits) lowStock++;
      if (e.batches.some((b) => b.qtyOnHandBaseUnits > 0 && b.expiryStatus === 'NEAR_EXPIRY')) {
        nearExpiry++;
      }
      if (e.expiredUnits > 0) expired++;
      for (const b of e.batches) {
        if (b.expiryStatus !== 'EXPIRED' && b.qtyOnHandBaseUnits > 0) {
          totalMrpPaise += Math.round((b.qtyOnHandBaseUnits * b.mrpPaise) / Math.max(1, e.item.packSize));
          totalPtrPaise += Math.round((b.qtyOnHandBaseUnits * b.ptrPaise) / Math.max(1, e.item.packSize));
        }
      }
    }
    return {
      total: enrichedItems.length,
      lowStock,
      nearExpiry,
      expired,
      outOfStock,
      totalMrpPaise,
      totalPtrPaise,
    };
  }, [enrichedItems]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedItems.filter((e) => {
      if (rackFilter !== 'ALL' && e.item.rackLocation !== rackFilter) return false;
      if (q) {
        const hit =
          e.item.name.toLowerCase().includes(q) ||
          e.item.composition.toLowerCase().includes(q) ||
          e.item.manufacturer.toLowerCase().includes(q) ||
          e.item.rackLocation.toLowerCase().includes(q) ||
          e.item.barcodes.some((b) => b.toLowerCase().includes(q));
        if (!hit) return false;
      }
      if (filter === 'LOW_STOCK') {
        return e.sellableUnits > 0 && e.sellableUnits <= e.item.reorderLevelUnits;
      }
      if (filter === 'OUT_OF_STOCK') return e.sellableUnits <= 0;
      if (filter === 'EXPIRED') return e.expiredUnits > 0;
      if (filter === 'NEAR_30') {
        return e.batches.some((b) => b.qtyOnHandBaseUnits > 0 && b.daysLeft >= 0 && b.daysLeft <= 30);
      }
      if (filter === 'NEAR_60') {
        return e.batches.some((b) => b.qtyOnHandBaseUnits > 0 && b.daysLeft >= 0 && b.daysLeft <= 60);
      }
      if (filter === 'NEAR_90') {
        return e.batches.some((b) => b.qtyOnHandBaseUnits > 0 && b.daysLeft >= 0 && b.daysLeft <= 90);
      }
      return true;
    });
  }, [enrichedItems, search, filter, rackFilter]);

  const selectedEntry = enrichedItems.find((e) => e.item.id === selectedItemId) ?? null;

  const quickTallyEntry = useMemo(
    () => enrichedItems.find((e) => e.item.id === quickTallyForm.itemId) ?? null,
    [enrichedItems, quickTallyForm.itemId]
  );

  const quickTallyPreview = useMemo(() => {
    if (!quickTallyEntry) return null;
    const packSize = Math.max(1, quickTallyEntry.item.packSize);
    const selectedBatch =
      quickTallyForm.batchId !== '__NEW__'
        ? quickTallyEntry.batches.find((b) => b.id === quickTallyForm.batchId) ?? null
        : null;
    const currentBatchUnits = selectedBatch?.qtyOnHandBaseUnits ?? 0;
    const enteredUnits =
      Math.max(0, Math.round(quickTallyForm.packs)) * packSize +
      Math.max(0, Math.round(quickTallyForm.looseUnits));
    const deltaUnits =
      quickTallyForm.mode === 'ADD' ? enteredUnits : enteredUnits - currentBatchUnits;
    const newBatchUnits =
      quickTallyForm.mode === 'ADD' ? currentBatchUnits + enteredUnits : enteredUnits;
    const newTotalUnits = Math.max(0, quickTallyEntry.sellableUnits + deltaUnits);
    return {
      packSize,
      selectedBatch,
      currentBatchUnits,
      enteredUnits,
      deltaUnits,
      newBatchUnits,
      newTotalUnits,
    };
  }, [quickTallyEntry, quickTallyForm]);

  const selectedMovements = useMemo(() => {
    if (!selectedEntry) return [];
    return movements
      .filter((m) => m.itemId === selectedEntry.item.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 8);
  }, [movements, selectedEntry]);

  const openQuickTallyModal = (
    entry: NonNullable<typeof selectedEntry>,
    mode: 'ADD' | 'TALLY' = 'ADD',
    batchId?: string
  ) => {
    const targetBatch =
      entry.batches.find((b) => b.id === batchId) ?? entry.batches[0];
    const currentUnits = targetBatch?.qtyOnHandBaseUnits ?? 0;
    const split =
      mode === 'TALLY'
        ? splitUnitsToPacksAndLoose(currentUnits, entry.item.packSize)
        : { packs: 0, loose: 0 };

    setSelectedItemId(entry.item.id);
    setQuickTallyForm({
      itemId: entry.item.id,
      mode,
      batchId: targetBatch?.id ?? '__NEW__',
      packs: split.packs,
      looseUnits: split.loose,
      reason: '',
      newBatchNo: '',
      newExpiryDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
      newPtrRupees: targetBatch ? targetBatch.ptrPaise / 100 : 0,
      newMrpRupees: targetBatch ? targetBatch.mrpPaise / 100 : 0,
      newSupplierName: targetBatch?.supplierName || 'Direct Counter Stock-In',
      newPurchaseBillNo: '',
    });
    setQuickTallyOpen(true);
  };

  const handleSaveQuickTally = async (e: React.FormEvent) => {
    e.preventDefault();
    const entry = enrichedItems.find((x) => x.item.id === quickTallyForm.itemId);
    if (!entry) return;

    const totalEntered =
      Math.max(0, Math.round(quickTallyForm.packs)) * Math.max(1, entry.item.packSize) +
      Math.max(0, Math.round(quickTallyForm.looseUnits));

    if (quickTallyForm.mode === 'ADD' && totalEntered <= 0) {
      pushToast({
        kind: 'warning',
        title: `Enter ${entry.item.packUnitLabel}s or ${entry.item.looseUnitLabel}s to add`,
      });
      return;
    }

    try {
      const res = await quickAddOrTallyStock({
        itemId: entry.item.id,
        mode: quickTallyForm.mode,
        batchId: quickTallyForm.batchId,
        newBatch:
          quickTallyForm.batchId === '__NEW__'
            ? {
                batchNo: quickTallyForm.newBatchNo,
                expiryDate: quickTallyForm.newExpiryDate,
                ptrPaise: Math.round(quickTallyForm.newPtrRupees * 100),
                mrpPaise: Math.round(quickTallyForm.newMrpRupees * 100),
                supplierName: quickTallyForm.newSupplierName,
                purchaseBillNo: quickTallyForm.newPurchaseBillNo,
              }
            : undefined,
        packs: quickTallyForm.packs,
        looseUnits: quickTallyForm.looseUnits,
        reason: quickTallyForm.reason,
      });

      pushToast({
        kind: 'success',
        title:
          quickTallyForm.mode === 'ADD'
            ? `Added +${res.deltaUnits} ${entry.item.looseUnitLabel}s to ${entry.item.name}`
            : `Tallied ${entry.item.name} (${res.batchNo}) to ${res.newBatchUnits} ${entry.item.looseUnitLabel}s`,
        description: `Batch ${res.batchNo}: ${res.previousBatchUnits} → ${res.newBatchUnits} ${entry.item.looseUnitLabel}s (${formatStockUnitsBreakdown(
          res.newBatchUnits,
          entry.item.packSize,
          entry.item.packUnitLabel,
          entry.item.looseUnitLabel
        )})`,
      });
      setQuickTallyOpen(false);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Stock update failed',
        description: err instanceof Error ? err.message : 'Unable to save stock change',
      });
    }
  };

  const openEditModal = (entry: NonNullable<typeof selectedEntry>, batchId?: string) => {
    const targetBatch =
      entry.batches.find((b) => b.id === batchId) ?? entry.batches[0];
    setEditForm({
      name: entry.item.name,
      composition: entry.item.composition,
      manufacturer: entry.item.manufacturer,
      category: entry.item.category || 'General',
      rackLocation: entry.item.rackLocation,
      hsnCode: entry.item.hsnCode,
      gstRateBps: entry.item.gstRateBps,
      schedule: entry.item.schedule,
      packSize: entry.item.packSize,
      packUnitLabel: entry.item.packUnitLabel || 'Strip',
      looseUnitLabel: entry.item.looseUnitLabel || 'Tab',
      reorderLevelUnits: entry.item.reorderLevelUnits,
      defaultDiscountBps: entry.item.defaultDiscountBps,
      isRefrigerated: Boolean(entry.item.isRefrigerated),
      isNonReturnable: Boolean(entry.item.isNonReturnable),
      batchId: targetBatch?.id ?? '',
      batchNo: targetBatch?.batchNo ?? '',
      expiryDate: targetBatch?.expiryDate ?? new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
      mrpRupees: targetBatch ? targetBatch.mrpPaise / 100 : 0,
      ptrRupees: targetBatch ? targetBatch.ptrPaise / 100 : 0,
      targetQtyBaseUnits: targetBatch?.qtyOnHandBaseUnits ?? 0,
    });
    setEditModalOpen(true);
  };

  const openBatchAdjustPopup = (
    entry: NonNullable<typeof selectedEntry>,
    batchId?: string,
    mode: 'INCREASE' | 'REDUCE' | 'SET' = 'INCREASE'
  ) => {
    const targetBatch = entry.batches.find((b) => b.id === batchId) ?? entry.batches[0];
    setSelectedItemId(entry.item.id);
    if (!targetBatch) {
      setAdjustBatchId('__NEW__');
      setAdjustMode('INCREASE');
      setAdjustPacks(0);
      setAdjustLoose(0);
      setAdjustNewBatchNo('');
      setAdjustNewExpiry(new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10));
      setAdjustNewPtrRupees(0);
      setAdjustNewMrpRupees(0);
      setAdjustReason('Opening / initial batch stock');
      setAdjustConfirmStep(false);
      setAdjustModalOpen(true);
      return;
    }
    setAdjustBatchId(targetBatch.id);
    setAdjustMode(mode);
    if (mode === 'SET') {
      const split = splitUnitsToPacksAndLoose(targetBatch.qtyOnHandBaseUnits, entry.item.packSize);
      setAdjustPacks(split.packs);
      setAdjustLoose(split.loose);
    } else {
      setAdjustPacks(0);
      setAdjustLoose(0);
    }
    setAdjustReason(
      mode === 'INCREASE'
        ? 'Additional batch stock received'
        : mode === 'REDUCE'
          ? 'Manual reduction / damaged / expired'
          : 'Manual physical batch tally'
    );
    setAdjustConfirmStep(false);
    setAdjustModalOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEntry) return;
    if (!editForm.name.trim()) {
      pushToast({ kind: 'error', title: 'Medicine name is required' });
      return;
    }

    try {
      const hasBatchValues =
        Boolean(editForm.batchId) ||
        editForm.targetQtyBaseUnits > 0 ||
        Boolean(editForm.batchNo.trim()) ||
        editForm.mrpRupees > 0 ||
        editForm.ptrRupees > 0;

      await updateItemAndBatch({
        item: {
          ...selectedEntry.item,
          name: editForm.name.trim(),
          composition: editForm.composition.trim() || editForm.name.trim(),
          manufacturer: editForm.manufacturer.trim() || 'Generic',
          category: editForm.category.trim() || 'General',
          rackLocation: editForm.rackLocation.trim() || 'Rack A-1',
          hsnCode: editForm.hsnCode.trim() || '3004',
          gstRateBps: editForm.gstRateBps,
          schedule: editForm.schedule,
          packSize: Math.max(1, Math.round(editForm.packSize)),
          packUnitLabel: editForm.packUnitLabel.trim() || 'Strip',
          looseUnitLabel: editForm.looseUnitLabel.trim() || 'Tab',
          reorderLevelUnits: Math.max(0, Math.round(editForm.reorderLevelUnits)),
          defaultDiscountBps: Math.max(0, Math.min(10000, Math.round(editForm.defaultDiscountBps))),
          isRefrigerated: editForm.isRefrigerated,
          isNonReturnable: editForm.isNonReturnable,
        },
        batchEdit: hasBatchValues
          ? {
              batchId: editForm.batchId,
              batchNo: editForm.batchNo,
              expiryDate: editForm.expiryDate,
              mrpPaise: Math.round(editForm.mrpRupees * 100),
              ptrPaise: Math.round(editForm.ptrRupees * 100),
              targetQtyBaseUnits: Math.max(0, Math.round(editForm.targetQtyBaseUnits)),
            }
          : undefined,
      });
      pushToast({ kind: 'success', title: `Updated ${editForm.name.trim()}` });
      setEditModalOpen(false);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Save changes failed',
        description: err instanceof Error ? err.message : 'Unable to update item',
      });
    }
  };

  const handleSaveNewItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = itemForm.name.trim();
    const parsed = itemFormSchema.safeParse({
      ...itemForm,
      name: trimmedName,
      composition: itemForm.composition.trim() || trimmedName,
      manufacturer: itemForm.manufacturer.trim() || 'Generic',
      hsnCode: itemForm.hsnCode.trim() || '3004',
      packSize: Math.max(1, Math.round(Number(itemForm.packSize) || 1)),
      reorderLevelUnits: Math.max(0, Math.round(Number(itemForm.reorderLevelUnits) || 0)),
      defaultDiscountBps: Math.max(0, Math.min(10000, Math.round(Number(itemForm.defaultDiscountBps) || 0))),
      barcodes: itemForm.barcode.trim() ? [itemForm.barcode.trim()] : [],
    });
    if (!parsed.success) {
      pushToast({
        kind: 'error',
        title: 'Invalid item fields',
        description: parsed.error.issues[0]?.message,
      });
      return;
    }

    const newItem: ItemMaster = {
      id: crypto.randomUUID(),
      pharmacyId: settings.pharmacyId,
      ...parsed.data,
      isActive: true,
      updatedAt: new Date().toISOString(),
      updatedBy: settings.activeUser.name,
    };

    const hasOpeningStock =
      itemForm.openingPacks > 0 ||
      itemForm.openingLoose > 0 ||
      Boolean(itemForm.openingBatchNo.trim()) ||
      itemForm.openingMrpRupees > 0 ||
      itemForm.openingPtrRupees > 0;

    try {
      await saveItemAndOptionalBatch(
        newItem,
        hasOpeningStock
          ? {
              batchNo: itemForm.openingBatchNo,
              expiryDate: itemForm.openingExpiryDate,
              qtyPacks: Math.max(0, Math.round(itemForm.openingPacks)),
              qtyLoose: Math.max(0, Math.round(itemForm.openingLoose)),
              ptrPaise: Math.round(itemForm.openingPtrRupees * 100),
              mrpPaise: Math.round(itemForm.openingMrpRupees * 100),
              supplierName: itemForm.openingSupplierName,
            }
          : undefined
      );
      const addedUnits =
        Math.max(0, Math.round(itemForm.openingPacks)) * Math.max(1, newItem.packSize) +
        Math.max(0, Math.round(itemForm.openingLoose));
      pushToast({
        kind: 'success',
        title: `Added ${newItem.name}`,
        description:
          addedUnits > 0
            ? `Initial stock: ${formatStockUnitsBreakdown(
                addedUnits,
                newItem.packSize,
                newItem.packUnitLabel,
                newItem.looseUnitLabel
              )} (${addedUnits} ${newItem.looseUnitLabel}s)`
            : 'Saved without opening stock.',
      });
      setSelectedItemId(newItem.id);
      setItemForm(createDefaultItemForm());
      setItemModalOpen(false);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Failed to save medicine',
        description: err instanceof Error ? err.message : 'Unable to create medicine',
      });
    }
  };

  const handleSavePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (purchaseLines.length === 0) {
      pushToast({ kind: 'warning', title: 'Add at least one medicine batch line first' });
      return;
    }
    const validLines = purchaseLines.filter((l) => l.qtyPacks > 0 || l.qtyLoose > 0);
    if (validLines.length === 0) {
      pushToast({
        kind: 'warning',
        title: 'Enter Packs or Loose Units (> 0) for at least one batch line',
      });
      return;
    }
    const effectiveBillNo =
      purchaseBillNo.trim() || `BILL-${new Date().toISOString().slice(2, 10).replace(/-/g, '')}`;
    try {
      await savePurchaseEntry({
        supplierName,
        purchaseBillNo: effectiveBillNo,
        purchaseDate,
        lines: validLines.map((l) => ({
          itemId: l.itemId,
          batchNo: l.batchNo,
          expiryDate: l.expiryDate,
          qtyPacks: l.qtyPacks,
          qtyLoose: l.qtyLoose,
          ptrPaise: Math.round(l.ptrRupees * 100),
          mrpPaise: Math.round(l.mrpRupees * 100),
        })),
      });
      pushToast({
        kind: 'success',
        title: `Stock-In Bill ${effectiveBillNo} recorded (${validLines.length} batch line${
          validLines.length > 1 ? 's' : ''
        })`,
      });
      setPurchaseLines([]);
      setPurchaseBillNo('');
      setPurchaseModalOpen(false);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Stock-In failed',
        description: err instanceof Error ? err.message : 'Unable to save purchase entry',
      });
    }
  };

  const adjustBatchObj = useMemo(
    () =>
      adjustBatchId === '__NEW__'
        ? null
        : selectedEntry?.batches.find((b) => b.id === adjustBatchId) ?? null,
    [selectedEntry, adjustBatchId]
  );

  const adjustComputed = useMemo(() => {
    if (!selectedEntry) return null;
    if (adjustBatchId !== '__NEW__' && !adjustBatchObj) return null;
    const packSize = Math.max(1, selectedEntry.item.packSize);
    const currentUnits = adjustBatchObj?.qtyOnHandBaseUnits ?? 0;
    const enteredUnits =
      Math.max(0, Math.round(adjustPacks)) * packSize + Math.max(0, Math.round(adjustLoose));
    let nextUnits = currentUnits;
    if (adjustBatchId === '__NEW__') {
      nextUnits = enteredUnits;
    } else if (adjustMode === 'INCREASE') {
      nextUnits = currentUnits + enteredUnits;
    } else if (adjustMode === 'REDUCE') {
      nextUnits = Math.max(0, currentUnits - enteredUnits);
    } else {
      nextUnits = enteredUnits;
    }
    const deltaUnits = nextUnits - currentUnits;
    const clampedReduce =
      adjustBatchId !== '__NEW__' && adjustMode === 'REDUCE' && enteredUnits > currentUnits;
    return {
      packSize,
      currentUnits,
      enteredUnits,
      nextUnits,
      deltaUnits,
      clampedReduce,
    };
  }, [selectedEntry, adjustBatchId, adjustBatchObj, adjustMode, adjustPacks, adjustLoose]);

  const handleConfirmBatchAdjustment = async () => {
    if (!selectedEntry || !adjustComputed) return;
    if (adjustComputed.deltaUnits === 0) {
      pushToast({ kind: 'info', title: 'No quantity change to apply' });
      setAdjustModalOpen(false);
      return;
    }
    try {
      if (adjustBatchId === '__NEW__') {
        const res = await quickAddOrTallyStock({
          itemId: selectedEntry.item.id,
          mode: 'ADD',
          batchId: '__NEW__',
          newBatch: {
            batchNo: adjustNewBatchNo,
            expiryDate: adjustNewExpiry,
            ptrPaise: Math.round(adjustNewPtrRupees * 100),
            mrpPaise: Math.round(adjustNewMrpRupees * 100),
            supplierName: 'Manual Adjustment',
          },
          packs: adjustPacks,
          looseUnits: adjustLoose,
          reason: adjustReason.trim() || 'Initial batch stock added via Adjust Qty',
        });
        pushToast({
          kind: 'success',
          title: `Created batch ${res.batchNo}: ${res.newBatchUnits} ${selectedEntry.item.looseUnitLabel}s`,
        });
      } else if (adjustBatchObj) {
        await recordStockAdjustment({
          itemId: selectedEntry.item.id,
          batchId: adjustBatchObj.id,
          qtyUnitsDelta: adjustComputed.deltaUnits,
          reason:
            adjustReason.trim() ||
            `${adjustMode === 'INCREASE' ? 'Increased' : adjustMode === 'REDUCE' ? 'Reduced' : 'Tallied'} batch ${adjustBatchObj.batchNo} (${adjustComputed.currentUnits} → ${adjustComputed.nextUnits})`,
        });
        pushToast({
          kind: 'success',
          title: `Batch ${adjustBatchObj.batchNo} updated: ${adjustComputed.currentUnits} → ${adjustComputed.nextUnits} ${selectedEntry.item.looseUnitLabel}s`,
        });
      }
      setAdjustConfirmStep(false);
      setAdjustModalOpen(false);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Adjustment failed',
        description: err instanceof Error ? err.message : 'Unable to update batch quantity',
      });
    }
  };

  const handleExportCsv = (onlyLowStock = false) => {
    const header =
      'Name,Composition,Manufacturer,HSN,GST%,Schedule,Rack,PackSize,SellableBaseUnits,PackBreakdown,MRP_INR\n';
    const targetRows = onlyLowStock
      ? enrichedItems.filter((e) => e.sellableUnits <= e.item.reorderLevelUnits)
      : enrichedItems;
    const rows = targetRows
      .map((e) =>
        [
          `"${e.item.name.replace(/"/g, '""')}"`,
          `"${e.item.composition.replace(/"/g, '""')}"`,
          `"${e.item.manufacturer.replace(/"/g, '""')}"`,
          e.item.hsnCode,
          e.item.gstRateBps / 100,
          e.item.schedule,
          e.item.rackLocation,
          e.item.packSize,
          e.sellableUnits,
          `"${formatStockUnitsBreakdown(
            e.sellableUnits,
            e.item.packSize,
            e.item.packUnitLabel,
            e.item.looseUnitLabel
          )}"`,
          e.primaryBatch ? (e.primaryBatch.mrpPaise / 100).toFixed(2) : '0.00',
        ].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pharmacy-bills-${onlyLowStock ? 'reorder' : 'stock'}-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCsv = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).slice(1).filter(Boolean);
    let imported = 0;
    for (const line of lines) {
      const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
      if (!cols[0]) continue;
      const item: ItemMaster = {
        id: crypto.randomUUID(),
        pharmacyId: settings.pharmacyId,
        name: cols[0],
        composition: cols[1] || cols[0],
        manufacturer: cols[2] || 'Generic',
        category: 'General',
        hsnCode: cols[3] || '3004',
        gstRateBps: Math.round(parseFloat(cols[4] || '12') * 100),
        schedule: (['OTC', 'H', 'H1', 'NARCOTIC'].includes(cols[5] || '')
          ? cols[5]
          : 'OTC') as DrugSchedule,
        packSize: Math.max(1, parseInt(cols[7] || '10', 10)),
        packUnitLabel: 'Strip',
        looseUnitLabel: 'Tab',
        barcodes: [],
        rackLocation: cols[6] || 'Rack A-1',
        reorderLevelUnits: 20,
        defaultDiscountBps: 0,
        isRefrigerated: false,
        isNonReturnable: false,
        isActive: true,
        updatedAt: new Date().toISOString(),
        updatedBy: settings.activeUser.name,
      };
      await saveItemAndOptionalBatch(item);
      imported++;
    }
    pushToast({ kind: 'success', title: `Imported ${imported} item(s) from CSV` });
    ev.target.value = '';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-on-surface">Items & Stock Inventory</h1>
          <p className="text-xs text-on-surface-variant">
            Append-only stock movements · FEFO batch tracking · Wholesaler purchase entry
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 h-10 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold cursor-pointer">
            <Upload className="w-4 h-4 text-primary" />
            <span>Import CSV</span>
            <input type="file" accept=".csv" className="hidden" onChange={handleImportCsv} />
          </label>
          <Button
            variant="secondary"
            icon={<Download className="w-4 h-4" />}
            onClick={() => handleExportCsv(false)}
          >
            Export CSV
          </Button>
          {stats.lowStock + stats.outOfStock > 0 && (
            <Button
              variant="secondary"
              icon={<Download className="w-4 h-4 text-status-amber" />}
              onClick={() => handleExportCsv(true)}
            >
              Reorder List ({stats.lowStock + stats.outOfStock})
            </Button>
          )}
          <Button
            variant="secondary"
            icon={<PackagePlus className="w-4 h-4 text-primary" />}
            onClick={() => {
              const lowItems = enrichedItems.filter(
                (e) => e.sellableUnits <= e.item.reorderLevelUnits
              );
              const seedItems = lowItems.length > 0 ? lowItems.slice(0, 8) : enrichedItems.slice(0, 1);
              setPurchaseLines(
                seedItems.map((e) => ({
                  itemId: e.item.id,
                  batchNo: '',
                  expiryDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
                  qtyPacks: 10,
                  qtyLoose: 0,
                  ptrRupees: e.primaryBatch ? e.primaryBatch.ptrPaise / 100 : 100,
                  mrpRupees: e.primaryBatch ? e.primaryBatch.mrpPaise / 100 : 140,
                }))
              );
              setPurchaseModalOpen(true);
            }}
          >
            Reorder / Stock-In
          </Button>
          <Button
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setItemModalOpen(true)}
          >
            New Item
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <SummaryCard label="Total Active SKUs" value={String(stats.total)} tone="primary" />
        <SummaryCard
          label="Stock Value (PTR)"
          value={formatInr(stats.totalPtrPaise)}
          sublabel={`MRP: ${formatInr(stats.totalMrpPaise)}`}
          tone="primary"
        />
        <SummaryCard label="Low Stock Alerts" value={String(stats.lowStock)} tone="amber" />
        <SummaryCard
          label={`Near Expiry (≤ ${settings.nearExpiryDays}d)`}
          value={String(stats.nearExpiry)}
          tone="amber"
        />
        <SummaryCard
          label="Expired / Out of Stock"
          value={`${stats.expired} / ${stats.outOfStock}`}
          tone="crimson"
        />
      </div>

      {/* Filters */}
      <div className="elevation-1 rounded-xl p-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[220px]">
            <Input
              placeholder="Filter by medicine name, salt, rack, manufacturer, or barcode..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            value={rackFilter}
            onChange={(e) => setRackFilter(e.target.value)}
            className="h-10 px-3 rounded border border-slate-300 bg-white text-xs font-semibold"
            aria-label="Filter by rack"
          >
            <option value="ALL">All Racks</option>
            {racks.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['ALL', `All Items (${stats.total})`],
              ['LOW_STOCK', `Low Stock (${stats.lowStock})`],
              ['NEAR_30', 'Near Exp ≤30d'],
              ['NEAR_60', 'Near Exp ≤60d'],
              ['NEAR_90', `Near Exp ≤90d (${stats.nearExpiry})`],
              ['EXPIRED', `Expired Stock (${stats.expired})`],
              ['OUT_OF_STOCK', `Out of Stock (${stats.outOfStock})`],
            ] as Array<[StockFilter, string]>
          ).map(([id, label]) => (
            <Chip key={id} selected={filter === id} onClick={() => setFilter(id)}>
              {label}
            </Chip>
          ))}
        </div>
      </div>

      {/* Main Split: Grid + Batch Detail Drawer */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-3 items-start">
        <div className={selectedEntry ? 'xl:col-span-8' : 'xl:col-span-12'}>
          <DataGrid
            rows={filtered}
            getRowKey={(r) => r.item.id}
            selectedKey={selectedItemId}
            onSelectRow={(r) => setSelectedItemId(r.item.id)}
            columns={[
              {
                key: 'name',
                header: 'Medicine & Salt',
                render: (r) => (
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-on-surface">{r.item.name}</span>
                      {r.item.schedule !== 'OTC' && (
                        <StatusBadge variant="rx-h" label={`Rx-${r.item.schedule}`} />
                      )}
                    </div>
                    <div className="text-xs text-on-surface-variant truncate max-w-xs">
                      {r.item.composition} · {r.item.manufacturer}
                    </div>
                  </div>
                ),
              },
              {
                key: 'rack',
                header: 'Rack',
                align: 'center',
                render: (r) => (
                  <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-surface-container">
                    {r.item.rackLocation}
                  </span>
                ),
              },
              {
                key: 'gst',
                header: 'GST',
                align: 'center',
                render: (r) => <span className="font-mono text-xs">{r.item.gstRateBps / 100}%</span>,
              },
              {
                key: 'mrp',
                header: 'Pack MRP',
                align: 'right',
                render: (r) => (
                  <span className="font-mono text-xs font-semibold tabular-nums">
                    {r.primaryBatch ? formatInr(r.primaryBatch.mrpPaise) : '-'}
                  </span>
                ),
              },
              {
                key: 'stock',
                header: 'Sellable Stock',
                align: 'right',
                render: (r) => {
                  const tone =
                    r.sellableUnits <= 0
                      ? 'expired'
                      : r.sellableUnits <= r.item.reorderLevelUnits
                        ? 'near-expiry'
                        : 'in-stock';
                  return (
                    <div className="inline-flex flex-col items-end gap-0.5">
                      <StatusBadge
                        variant={tone}
                        showDot
                        label={`${r.sellableUnits} ${r.item.looseUnitLabel}s`}
                      />
                      {r.item.packSize > 1 && r.sellableUnits > 0 && (
                        <span className="text-[10px] font-mono text-on-surface-variant">
                          {formatStockUnitsBreakdown(
                            r.sellableUnits,
                            r.item.packSize,
                            r.item.packUnitLabel,
                            r.item.looseUnitLabel
                          )}
                        </span>
                      )}
                    </div>
                  );
                },
              },
              {
                key: 'exp',
                header: 'Earliest Exp',
                align: 'center',
                render: (r) =>
                  r.primaryBatch ? (
                    <span className="font-mono text-xs">{r.primaryBatch.expiryDisplay}</span>
                  ) : (
                    '-'
                  ),
              },
              {
                key: 'quick',
                header: 'Quick Stock',
                align: 'right',
                render: (r) => (
                  <button
                    type="button"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      openQuickTallyModal(r, 'ADD');
                    }}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-[11px] font-semibold whitespace-nowrap"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Stock / Tally</span>
                  </button>
                ),
              },
            ]}
          />
        </div>

        {selectedEntry && (
          <div className="xl:col-span-4 elevation-1 rounded-xl p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-on-surface truncate">
                  {selectedEntry.item.name}
                </h3>
                <p className="text-xs text-on-surface-variant truncate">
                  {selectedEntry.item.composition}
                </p>
                <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                  HSN {selectedEntry.item.hsnCode} · Pack of {selectedEntry.item.packSize}{' '}
                  {selectedEntry.item.looseUnitLabel}s · {selectedEntry.item.rackLocation}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Button
                size="sm"
                variant="primary"
                icon={<PackagePlus className="w-3.5 h-3.5" />}
                onClick={() => openQuickTallyModal(selectedEntry, 'ADD')}
              >
                Add Stock / Tally
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<Pencil className="w-3.5 h-3.5" />}
                onClick={() => openEditModal(selectedEntry)}
              >
                Edit Item / MRP / Qty
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<SlidersHorizontal className="w-3.5 h-3.5" />}
                onClick={() => openBatchAdjustPopup(selectedEntry, selectedEntry.batches[0]?.id, 'INCREASE')}
              >
                Adjust Qty
              </Button>
              <Button
                size="sm"
                variant="secondary"
                icon={<Ban className="w-3.5 h-3.5 text-status-amber" />}
                onClick={async () => {
                  await markItemOutOfStock(selectedEntry.item.id);
                  pushToast({
                    kind: 'info',
                    title: `${selectedEntry.item.name} marked Out of Stock`,
                  });
                }}
              >
                Keep Out of Stock
              </Button>
              <Button
                size="sm"
                variant="danger"
                icon={<Trash2 className="w-3.5 h-3.5" />}
                onClick={() => setDeleteConfirmOpen(true)}
              >
                Delete
              </Button>
            </div>

            <div className="text-xs font-bold uppercase tracking-wider text-on-surface-variant pt-1">
              Batches ({selectedEntry.batches.length})
            </div>
            <div className="space-y-2">
              {selectedEntry.batches.map((b) => (
                <div
                  key={b.id}
                  className="p-2.5 rounded-lg border border-slate-200 bg-surface-container-low/50 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-on-surface">{b.batchNo}</span>
                    <div className="flex items-center gap-1.5">
                      {b.expiryStatus === 'EXPIRED' ? (
                        <StatusBadge variant="expired" label={`EXP ${b.expiryDisplay}`} />
                      ) : b.expiryStatus === 'NEAR_EXPIRY' ? (
                        <StatusBadge
                          variant="near-expiry"
                          label={`EXP ${b.expiryDisplay} (${b.daysLeft}d)`}
                        />
                      ) : (
                        <StatusBadge variant="in-stock" label={`EXP ${b.expiryDisplay}`} />
                      )}
                      <button
                        type="button"
                        onClick={() => openBatchAdjustPopup(selectedEntry, b.id, 'INCREASE')}
                        className="px-1.5 py-0.5 rounded bg-primary/10 hover:bg-primary/20 text-primary font-semibold text-[11px]"
                        title="Increase or Reduce batch quantity with confirmation"
                      >
                        + / − Qty
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(selectedEntry, b.id)}
                        className="p-1 rounded hover:bg-white text-primary"
                        title="Edit this batch Qty / MRP"
                        aria-label={`Edit batch ${b.batchNo}`}
                      >
                        <Pencil className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between font-mono text-on-surface-variant">
                    <span>
                      PTR {formatInr(b.ptrPaise)} · MRP {formatInr(b.mrpPaise)}
                    </span>
                    <strong className="text-on-surface">
                      {b.qtyOnHandBaseUnits} {selectedEntry.item.looseUnitLabel}s
                    </strong>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {b.supplierName} · Bill {b.purchaseBillNo}
                  </div>
                </div>
              ))}
            </div>

            {selectedMovements.length > 0 && (
              <div className="pt-2 border-t border-slate-200 space-y-1.5">
                <div className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                  Recent Stock Ledger
                </div>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {selectedMovements.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between text-[11px] px-2 py-1 rounded bg-white border border-slate-100"
                    >
                      <span className="truncate">
                        <strong className="font-mono">{m.type}</strong> ·{' '}
                        {m.reason || m.referenceType}
                      </span>
                      <span
                        className={`font-mono font-bold shrink-0 ml-2 ${
                          m.qtyUnitsDelta >= 0
                            ? 'text-status-emerald-text'
                            : 'text-status-crimson-text'
                        }`}
                      >
                        {m.qtyUnitsDelta >= 0 ? '+' : ''}
                        {m.qtyUnitsDelta}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add Item Modal */}
      <Modal
        open={itemModalOpen}
        onClose={() => setItemModalOpen(false)}
        title="Add New Medicine to Master"
        subtitle="Enter medicine details and initial stock quantity (e.g., 100 strips)."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveNewItem} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <Input
                label="Medicine Name *"
                placeholder="e.g. Dolo 650 Tablet"
                value={itemForm.name}
                onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
              />
            </div>
            <Input
              label="Manufacturer"
              placeholder="e.g. Micro Labs"
              value={itemForm.manufacturer}
              onChange={(e) => setItemForm({ ...itemForm, manufacturer: e.target.value })}
            />
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Category / Type
              </label>
              <select
                value={itemForm.category}
                onChange={(e) => setItemForm({ ...itemForm, category: e.target.value })}
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm"
              >
                {[
                  'General',
                  'Antibiotic',
                  'Analgesic',
                  'Gastro',
                  'Cardiac',
                  'Diabetic',
                  'Antihistamine',
                  'Respiratory',
                  'Vitamins',
                  'Pediatric',
                  'Surgical',
                  'Critical Care',
                  'Nutrition',
                  'Devices',
                ].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Initial Stock Section — Immediately Visible Without Scrolling */}
          <div className="p-3 rounded-lg bg-surface-container-low border border-primary/30 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                Opening Stock &amp; Initial Batch (Optional)
              </span>
              <span className="text-xs font-mono font-semibold text-primary">
                Total:{' '}
                {Math.max(0, Math.round(itemForm.openingPacks)) *
                  Math.max(1, Math.round(itemForm.packSize)) +
                  Math.max(0, Math.round(itemForm.openingLoose))}{' '}
                {itemForm.looseUnitLabel || 'Tab'}s
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              <div className="col-span-2 sm:col-span-1 lg:col-span-2 space-y-1">
                <NumericInput
                  label={`Opening ${itemForm.packUnitLabel || 'Strip'}s`}
                  value={itemForm.openingPacks}
                  onValueChange={(v) => setItemForm({ ...itemForm, openingPacks: v })}
                  className="font-mono font-bold"
                />
                <div className="flex flex-wrap gap-1">
                  {[10, 25, 50, 100].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() =>
                        setItemForm((f) => ({ ...f, openingPacks: f.openingPacks + n }))
                      }
                      className="px-1.5 py-0.5 rounded bg-white hover:bg-slate-100 border border-slate-200 font-mono text-[10px] font-semibold"
                    >
                      +{n}
                    </button>
                  ))}
                </div>
              </div>
              <NumericInput
                label={`Loose ${itemForm.looseUnitLabel || 'Tab'}s`}
                value={itemForm.openingLoose}
                onValueChange={(v) => setItemForm({ ...itemForm, openingLoose: v })}
                className="font-mono"
              />
              <NumericInput
                label="MRP (₹/pack)"
                allowDecimal
                value={itemForm.openingMrpRupees}
                onValueChange={(v) => setItemForm({ ...itemForm, openingMrpRupees: v })}
                className="font-mono"
              />
              <NumericInput
                label="PTR (₹/pack)"
                allowDecimal
                value={itemForm.openingPtrRupees}
                onValueChange={(v) => setItemForm({ ...itemForm, openingPtrRupees: v })}
                className="font-mono"
              />
              <Input
                label="Batch No"
                placeholder="Auto if blank"
                value={itemForm.openingBatchNo}
                onChange={(e) => setItemForm({ ...itemForm, openingBatchNo: e.target.value })}
                className="font-mono uppercase"
              />
              <Input
                label="Expiry"
                type="date"
                value={itemForm.openingExpiryDate}
                onChange={(e) => setItemForm({ ...itemForm, openingExpiryDate: e.target.value })}
              />
              <NumericInput
                label={`Units / ${itemForm.packUnitLabel || 'Strip'}`}
                min={1}
                value={itemForm.packSize}
                onValueChange={(v) => setItemForm({ ...itemForm, packSize: Math.max(1, v) })}
                className="font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <Input
              label="Salt / Composition"
              placeholder="Optional (defaults to Medicine Name)"
              value={itemForm.composition}
              onChange={(e) => setItemForm({ ...itemForm, composition: e.target.value })}
            />
            <Input
              label="Rack / Shelf"
              value={itemForm.rackLocation}
              onChange={(e) => setItemForm({ ...itemForm, rackLocation: e.target.value })}
            />
            <Input
              label="HSN Code"
              value={itemForm.hsnCode}
              onChange={(e) => setItemForm({ ...itemForm, hsnCode: e.target.value })}
            />
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                GST Slab
              </label>
              <select
                value={itemForm.gstRateBps}
                onChange={(e) => setItemForm({ ...itemForm, gstRateBps: Number(e.target.value) })}
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm"
              >
                {settings.gstSlabsBps.map((b) => (
                  <option key={b} value={b}>
                    {b / 100}%
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Schedule
              </label>
              <select
                value={itemForm.schedule}
                onChange={(e) =>
                  setItemForm({ ...itemForm, schedule: e.target.value as DrugSchedule })
                }
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm"
              >
                <option value="OTC">OTC</option>
                <option value="H">Schedule H</option>
                <option value="H1">Schedule H1</option>
                <option value="NARCOTIC">Narcotic / Psychotropic</option>
              </select>
            </div>
            <Input
              label="Pack Unit (e.g. Strip, Box)"
              value={itemForm.packUnitLabel}
              onChange={(e) => setItemForm({ ...itemForm, packUnitLabel: e.target.value })}
            />
            <Input
              label="Loose Unit (e.g. Tab, Cap)"
              value={itemForm.looseUnitLabel}
              onChange={(e) => setItemForm({ ...itemForm, looseUnitLabel: e.target.value })}
            />
            <NumericInput
              label="Low Stock Alert (base units)"
              value={itemForm.reorderLevelUnits}
              onValueChange={(v) => setItemForm({ ...itemForm, reorderLevelUnits: v })}
            />
            <Input
              label="Barcode"
              value={itemForm.barcode}
              onChange={(e) => setItemForm({ ...itemForm, barcode: e.target.value })}
            />
            <NumericInput
              label="Default Discount (%)"
              allowDecimal
              max={100}
              value={itemForm.defaultDiscountBps / 100}
              onValueChange={(v) =>
                setItemForm({
                  ...itemForm,
                  defaultDiscountBps: Math.round(v * 100),
                })
              }
            />
          </div>

          <div className="flex flex-wrap gap-4 pt-1 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={itemForm.isRefrigerated}
                onChange={(e) => setItemForm({ ...itemForm, isRefrigerated: e.target.checked })}
                className="rounded border-slate-300"
              />
              <span>Cold-Chain / Refrigerated Storage</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={itemForm.isNonReturnable}
                onChange={(e) => setItemForm({ ...itemForm, isNonReturnable: e.target.checked })}
                className="rounded border-slate-300"
              />
              <span>Non-Returnable Item</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" onClick={() => setItemModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Medicine
            </Button>
          </div>
        </form>
      </Modal>

      {/* Purchase / Stock-In Modal */}
      <Modal
        open={purchaseModalOpen}
        onClose={() => setPurchaseModalOpen(false)}
        title="Purchase / Stock-In Entry"
        subtitle="Add supplier invoice batches with packs, loose units, and pricing."
        maxWidthClass="max-w-5xl"
      >
        <form onSubmit={handleSavePurchase} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Supplier / Wholesaler"
              value={supplierName}
              onChange={(e) => setSupplierName(e.target.value)}
            />
            <Input
              label="Supplier Bill No *"
              value={purchaseBillNo}
              onChange={(e) => setPurchaseBillNo(e.target.value)}
              placeholder="e.g. NBMA-4491"
            />
            <Input
              label="Bill Date"
              type="date"
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
            />
          </div>

          {items.length === 0 ? (
            <div className="p-4 rounded-lg border border-dashed border-slate-300 bg-surface-container-low text-center space-y-2">
              <p className="text-xs text-on-surface-variant">
                No medicines exist in inventory yet. Add a medicine first before adding purchase batches.
              </p>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setPurchaseModalOpen(false);
                  setItemModalOpen(true);
                }}
              >
                + Add First Medicine
              </Button>
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[48vh] overflow-y-auto pr-1">
              {purchaseLines.length === 0 && (
                <div className="p-3 rounded-lg border border-dashed border-slate-300 text-xs text-center text-on-surface-variant">
                  Click <strong>+ Add Batch Line</strong> below to add a medicine batch.
                </div>
              )}
              {purchaseLines.map((line, idx) => {
                const entry = enrichedItems.find((e) => e.item.id === line.itemId);
                const packSize = Math.max(1, entry?.item.packSize ?? 1);
                const totalItemsInLine =
                  Math.max(0, Math.round(line.qtyPacks)) * packSize +
                  Math.max(0, Math.round(line.qtyLoose));
                return (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-surface-container-low border border-slate-200 space-y-2"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
                      <div className="sm:col-span-5">
                        <label className="block text-[11px] font-semibold mb-1">
                          Medicine ({entry?.item.packUnitLabel ?? 'Pack'} = {packSize}{' '}
                          {entry?.item.looseUnitLabel ?? 'Unit'}s)
                        </label>
                        <select
                          value={line.itemId}
                          onChange={(e) => {
                            const nextItemId = e.target.value;
                            const targetEntry = enrichedItems.find((x) => x.item.id === nextItemId);
                            const next = [...purchaseLines];
                            next[idx] = {
                              ...line,
                              itemId: nextItemId,
                              ptrRupees: targetEntry?.primaryBatch
                                ? targetEntry.primaryBatch.ptrPaise / 100
                                : line.ptrRupees,
                              mrpRupees: targetEntry?.primaryBatch
                                ? targetEntry.primaryBatch.mrpPaise / 100
                                : line.mrpRupees,
                            };
                            setPurchaseLines(next);
                          }}
                          className="w-full h-9 rounded border border-slate-300 bg-white px-2 text-xs font-medium"
                        >
                          {items.map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-3">
                        <Input
                          label="Batch No"
                          placeholder="Auto if blank"
                          value={line.batchNo}
                          onChange={(e) => {
                            const next = [...purchaseLines];
                            next[idx] = { ...line, batchNo: e.target.value };
                            setPurchaseLines(next);
                          }}
                          className="font-mono uppercase"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <Input
                          label="Expiry Date"
                          type="date"
                          value={line.expiryDate}
                          onChange={(e) => {
                            const next = [...purchaseLines];
                            next[idx] = { ...line, expiryDate: e.target.value };
                            setPurchaseLines(next);
                          }}
                        />
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setPurchaseLines(purchaseLines.filter((_, i) => i !== idx))
                          }
                          className="h-9 px-2.5 rounded border border-slate-300 bg-white hover:bg-error-container text-error"
                          title="Remove batch line"
                          aria-label={`Remove batch line ${idx + 1}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-12 gap-2 items-end">
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-semibold mb-1">
                          {entry?.item.packUnitLabel ?? 'Pack'}s (×{packSize})
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...purchaseLines];
                              next[idx] = {
                                ...line,
                                qtyPacks: Math.max(0, line.qtyPacks - 1),
                              };
                              setPurchaseLines(next);
                            }}
                            className="h-9 w-8 rounded border border-slate-300 bg-white hover:bg-slate-100 flex items-center justify-center"
                            aria-label="Decrease packs"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="number"
                            min={0}
                            value={line.qtyPacks}
                            onFocus={(e) => e.currentTarget.select()}
                            onChange={(e) => {
                              const next = [...purchaseLines];
                              next[idx] = {
                                ...line,
                                qtyPacks: Math.max(0, Number(e.target.value) || 0),
                              };
                              setPurchaseLines(next);
                            }}
                            className="w-full h-9 rounded border border-slate-300 bg-white px-2 text-center font-mono text-xs font-bold"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...purchaseLines];
                              next[idx] = { ...line, qtyPacks: line.qtyPacks + 1 };
                              setPurchaseLines(next);
                            }}
                            className="h-9 w-8 rounded border border-slate-300 bg-white hover:bg-slate-100 flex items-center justify-center"
                            aria-label="Increase packs"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[11px] font-semibold mb-1">
                          Loose {entry?.item.looseUnitLabel ?? 'Unit'}s
                        </label>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...purchaseLines];
                              next[idx] = {
                                ...line,
                                qtyLoose: Math.max(0, line.qtyLoose - 1),
                              };
                              setPurchaseLines(next);
                            }}
                            className="h-9 w-8 rounded border border-slate-300 bg-white hover:bg-slate-100 flex items-center justify-center"
                            aria-label="Decrease loose units"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="number"
                            min={0}
                            value={line.qtyLoose}
                            onFocus={(e) => e.currentTarget.select()}
                            onChange={(e) => {
                              const next = [...purchaseLines];
                              next[idx] = {
                                ...line,
                                qtyLoose: Math.max(0, Number(e.target.value) || 0),
                              };
                              setPurchaseLines(next);
                            }}
                            className="w-full h-9 rounded border border-slate-300 bg-white px-2 text-center font-mono text-xs font-bold"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...purchaseLines];
                              next[idx] = { ...line, qtyLoose: line.qtyLoose + 1 };
                              setPurchaseLines(next);
                            }}
                            className="h-9 w-8 rounded border border-slate-300 bg-white hover:bg-slate-100 flex items-center justify-center"
                            aria-label="Increase loose units"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>

                      <div className="sm:col-span-2">
                        <Input
                          label="PTR ₹"
                          type="number"
                          step="0.01"
                          min={0}
                          value={line.ptrRupees}
                          onChange={(e) => {
                            const next = [...purchaseLines];
                            next[idx] = { ...line, ptrRupees: Number(e.target.value) };
                            setPurchaseLines(next);
                          }}
                          className="font-mono"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <Input
                          label="MRP ₹"
                          type="number"
                          step="0.01"
                          min={0}
                          value={line.mrpRupees}
                          onChange={(e) => {
                            const next = [...purchaseLines];
                            next[idx] = { ...line, mrpRupees: Number(e.target.value) };
                            setPurchaseLines(next);
                          }}
                          className="font-mono"
                        />
                      </div>
                      <div className="sm:col-span-2 text-right">
                        <div className="text-[10px] uppercase text-on-surface-variant font-semibold">
                          Items in Batch
                        </div>
                        <div className="font-mono text-xs font-bold text-primary">
                          +{totalItemsInLine} {entry?.item.looseUnitLabel ?? 'Unit'}s
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={items.length === 0}
                onClick={() => {
                  const defaultEntry = selectedEntry ?? enrichedItems[0];
                  if (!defaultEntry) {
                    pushToast({ kind: 'warning', title: 'Add a medicine first using New Item' });
                    return;
                  }
                  setPurchaseLines([
                    ...purchaseLines,
                    {
                      itemId: defaultEntry.item.id,
                      batchNo: '',
                      expiryDate: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
                      qtyPacks: 5,
                      qtyLoose: 0,
                      ptrRupees: defaultEntry.primaryBatch
                        ? defaultEntry.primaryBatch.ptrPaise / 100
                        : 100,
                      mrpRupees: defaultEntry.primaryBatch
                        ? defaultEntry.primaryBatch.mrpPaise / 100
                        : 140,
                    },
                  ]);
                }}
              >
                + Add Batch Line
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setPurchaseModalOpen(false);
                  setItemModalOpen(true);
                }}
              >
                + New Medicine
              </Button>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setPurchaseModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={items.length === 0}>
                Save Purchase Stock-In
              </Button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Batch Stock Increase / Reduce Pop-up with Explicit Confirmation */}
      <Modal
        open={adjustModalOpen}
        onClose={() => {
          setAdjustConfirmStep(false);
          setAdjustModalOpen(false);
        }}
        title="Batch Quantity — Increase / Reduce & Confirm"
        subtitle={selectedEntry?.item.name}
        maxWidthClass="max-w-lg"
      >
        {selectedEntry && adjustComputed && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Select Batch
              </label>
              <select
                value={adjustBatchId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setAdjustBatchId(nextId);
                  setAdjustConfirmStep(false);
                  if (adjustMode === 'SET' && nextId !== '__NEW__') {
                    const nextB = selectedEntry.batches.find((b) => b.id === nextId);
                    const split = splitUnitsToPacksAndLoose(
                      nextB?.qtyOnHandBaseUnits ?? 0,
                      selectedEntry.item.packSize
                    );
                    setAdjustPacks(split.packs);
                    setAdjustLoose(split.loose);
                  }
                }}
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm font-mono"
              >
                {selectedEntry.batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batchNo} · Exp {b.expiryDisplay} · On Hand: {b.qtyOnHandBaseUnits}{' '}
                    {selectedEntry.item.looseUnitLabel}s
                  </option>
                ))}
                <option value="__NEW__">+ Create New Batch Entry</option>
              </select>
            </div>

            {adjustBatchId === '__NEW__' ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-lg bg-surface-container-low border border-slate-200">
                <Input
                  label="Batch No"
                  placeholder="Auto if blank"
                  value={adjustNewBatchNo}
                  onChange={(e) => setAdjustNewBatchNo(e.target.value)}
                  className="font-mono uppercase"
                />
                <Input
                  label="Expiry Date"
                  type="date"
                  value={adjustNewExpiry}
                  onChange={(e) => setAdjustNewExpiry(e.target.value)}
                />
                <NumericInput
                  label="PTR (₹/pack)"
                  allowDecimal
                  value={adjustNewPtrRupees}
                  onValueChange={setAdjustNewPtrRupees}
                  className="font-mono"
                />
                <NumericInput
                  label="MRP (₹/pack)"
                  allowDecimal
                  value={adjustNewMrpRupees}
                  onValueChange={setAdjustNewMrpRupees}
                  className="font-mono"
                />
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-surface-container-low border border-slate-200">
                {(
                  [
                    ['INCREASE', '+ Increase Qty'],
                    ['REDUCE', '− Reduce Qty'],
                    ['SET', '= Exact Count'],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setAdjustMode(m);
                      setAdjustConfirmStep(false);
                      if (m === 'SET' && adjustBatchObj) {
                        const split = splitUnitsToPacksAndLoose(
                          adjustBatchObj.qtyOnHandBaseUnits,
                          selectedEntry.item.packSize
                        );
                        setAdjustPacks(split.packs);
                        setAdjustLoose(split.loose);
                      } else {
                        setAdjustPacks(0);
                        setAdjustLoose(0);
                      }
                      setAdjustReason(
                        m === 'INCREASE'
                          ? 'Additional batch stock received'
                          : m === 'REDUCE'
                            ? 'Manual reduction / damaged / expired'
                            : 'Manual physical batch tally'
                      );
                    }}
                    className={`h-9 rounded text-xs font-bold transition-colors ${
                      adjustMode === m
                        ? m === 'REDUCE'
                          ? 'bg-status-crimson text-white'
                          : 'bg-primary text-white'
                        : 'text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <NumericInput
                  label={`${selectedEntry.item.packUnitLabel}s (×${adjustComputed.packSize})`}
                  value={adjustPacks}
                  onValueChange={(v) => {
                    setAdjustPacks(v);
                    setAdjustConfirmStep(false);
                  }}
                  className="font-mono font-bold"
                />
                <div className="flex flex-wrap gap-1">
                  {[1, 5, 10, 50, 100].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        setAdjustPacks((v) => v + n);
                        setAdjustConfirmStep(false);
                      }}
                      className="px-2 py-0.5 rounded bg-surface-container-low hover:bg-slate-200 border border-slate-200 font-mono text-[11px] font-semibold"
                    >
                      +{n} {selectedEntry.item.packUnitLabel}s
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <NumericInput
                  label={`Loose ${selectedEntry.item.looseUnitLabel}s`}
                  value={adjustLoose}
                  onValueChange={(v) => {
                    setAdjustLoose(v);
                    setAdjustConfirmStep(false);
                  }}
                  className="font-mono font-bold"
                />
                <div className="flex flex-wrap gap-1">
                  {[1, 5, 10, 50, 100].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        setAdjustLoose((v) => v + n);
                        setAdjustConfirmStep(false);
                      }}
                      className="px-2 py-0.5 rounded bg-surface-container-low hover:bg-slate-200 border border-slate-200 font-mono text-[11px] font-semibold"
                    >
                      +{n} {selectedEntry.item.looseUnitLabel}s
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {adjustComputed.clampedReduce && (
              <p className="text-xs text-status-amber-text bg-status-amber-bg border border-amber-200 rounded px-2.5 py-1.5">
                Reduction exceeds current batch stock ({adjustComputed.currentUnits}{' '}
                {selectedEntry.item.looseUnitLabel}s); batch quantity will be set to 0.
              </p>
            )}

            <Input
              label="Reason *"
              value={adjustReason}
              onChange={(e) => setAdjustReason(e.target.value)}
            />

            <div className="p-3 rounded-lg bg-surface-container-low border border-slate-200 grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-[10px] font-semibold uppercase text-on-surface-variant">
                  Before
                </div>
                <div className="font-mono text-sm font-bold">
                  {adjustComputed.currentUnits} {selectedEntry.item.looseUnitLabel}s
                </div>
              </div>
              <div className="border-x border-slate-200">
                <div className="text-[10px] font-semibold uppercase text-on-surface-variant">
                  Change
                </div>
                <div
                  className={`font-mono text-sm font-bold ${
                    adjustComputed.deltaUnits > 0
                      ? 'text-status-emerald-text'
                      : adjustComputed.deltaUnits < 0
                        ? 'text-status-crimson-text'
                        : 'text-on-surface-variant'
                  }`}
                >
                  {adjustComputed.deltaUnits >= 0 ? '+' : ''}
                  {adjustComputed.deltaUnits}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase text-primary">
                  After Update
                </div>
                <div className="font-mono text-sm font-bold text-primary">
                  {adjustComputed.nextUnits} {selectedEntry.item.looseUnitLabel}s
                </div>
              </div>
            </div>

            {adjustConfirmStep ? (
              <div className="p-3 rounded-lg border border-primary/40 bg-primary/10 space-y-2.5">
                <div className="text-xs font-bold text-on-surface flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-primary shrink-0" />
                  <span>
                    Confirm updating Batch{' '}
                    <span className="font-mono">
                      {adjustBatchObj?.batchNo ?? (adjustNewBatchNo.trim() || 'NEW')}
                    </span>{' '}
                    from <span className="font-mono">{adjustComputed.currentUnits}</span> to{' '}
                    <span className="font-mono">{adjustComputed.nextUnits}</span>{' '}
                    {selectedEntry.item.looseUnitLabel}s (
                    {adjustComputed.deltaUnits >= 0 ? '+' : ''}
                    {adjustComputed.deltaUnits})?
                  </span>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="secondary" onClick={() => setAdjustConfirmStep(false)}>
                    Back
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    onClick={handleConfirmBatchAdjustment}
                  >
                    Confirm &amp; Save Batch Qty
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex justify-end gap-2 pt-1">
                <Button variant="secondary" onClick={() => setAdjustModalOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  icon={<AlertTriangle className="w-4 h-4" />}
                  disabled={adjustComputed.deltaUnits === 0}
                  onClick={() => setAdjustConfirmStep(true)}
                >
                  Review &amp; Confirm Change
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Edit Item / Salt / Batch Qty & MRP Modal */}
      <Modal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title={`Edit Medicine & Stock — ${selectedEntry?.item.name ?? ''}`}
        subtitle="Modify medicine details, salt composition, attributes, batch MRP, PTR, or quantity on hand."
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveEdit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <Input
              label="Medicine Name *"
              value={editForm.name}
              onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
            />
            <Input
              label="Salt / Composition"
              value={editForm.composition}
              onChange={(e) => setEditForm({ ...editForm, composition: e.target.value })}
            />
            <Input
              label="Manufacturer"
              value={editForm.manufacturer}
              onChange={(e) => setEditForm({ ...editForm, manufacturer: e.target.value })}
            />
            <Input
              label="Category"
              value={editForm.category}
              onChange={(e) => setEditForm({ ...editForm, category: e.target.value })}
            />
            <Input
              label="Rack / Shelf"
              value={editForm.rackLocation}
              onChange={(e) => setEditForm({ ...editForm, rackLocation: e.target.value })}
            />
            <Input
              label="HSN Code"
              value={editForm.hsnCode}
              onChange={(e) => setEditForm({ ...editForm, hsnCode: e.target.value })}
            />
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                GST Slab
              </label>
              <select
                value={editForm.gstRateBps}
                onChange={(e) => setEditForm({ ...editForm, gstRateBps: Number(e.target.value) })}
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm"
              >
                {settings.gstSlabsBps.map((b) => (
                  <option key={b} value={b}>
                    {b / 100}%
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Schedule
              </label>
              <select
                value={editForm.schedule}
                onChange={(e) =>
                  setEditForm({ ...editForm, schedule: e.target.value as DrugSchedule })
                }
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm"
              >
                <option value="OTC">OTC</option>
                <option value="H">Schedule H</option>
                <option value="H1">Schedule H1</option>
                <option value="NARCOTIC">Narcotic / Psychotropic</option>
              </select>
            </div>
            <NumericInput
              label="Pack Size (units/pack)"
              min={1}
              value={editForm.packSize}
              onValueChange={(v) => setEditForm({ ...editForm, packSize: Math.max(1, v) })}
            />
            <Input
              label="Pack Unit Label"
              value={editForm.packUnitLabel}
              onChange={(e) => setEditForm({ ...editForm, packUnitLabel: e.target.value })}
            />
            <Input
              label="Loose Unit Label"
              value={editForm.looseUnitLabel}
              onChange={(e) => setEditForm({ ...editForm, looseUnitLabel: e.target.value })}
            />
            <NumericInput
              label="Low Stock Alert Level"
              value={editForm.reorderLevelUnits}
              onValueChange={(v) => setEditForm({ ...editForm, reorderLevelUnits: v })}
            />
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={editForm.isRefrigerated}
                onChange={(e) => setEditForm({ ...editForm, isRefrigerated: e.target.checked })}
                className="rounded border-slate-300"
              />
              <span>Cold-Chain / Refrigerated</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer font-medium">
              <input
                type="checkbox"
                checked={editForm.isNonReturnable}
                onChange={(e) => setEditForm({ ...editForm, isNonReturnable: e.target.checked })}
                className="rounded border-slate-300"
              />
              <span>Non-Returnable</span>
            </label>
          </div>

          <div className="p-3 rounded-lg bg-surface-container-low border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                {editForm.batchId
                  ? 'Batch Pricing & Stock Quantity'
                  : 'Initial Batch Pricing & Stock Quantity (Optional)'}
              </span>
              <span className="text-[11px] font-mono text-on-surface-variant">
                {formatStockUnitsBreakdown(
                  editForm.targetQtyBaseUnits,
                  Math.max(1, editForm.packSize),
                  editForm.packUnitLabel || 'Strip',
                  editForm.looseUnitLabel || 'Tab'
                )}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <Input
                label="Batch No"
                placeholder="Auto if blank"
                value={editForm.batchNo}
                onChange={(e) => setEditForm({ ...editForm, batchNo: e.target.value })}
                className="font-mono uppercase"
              />
              <Input
                label="Expiry Date"
                type="date"
                value={editForm.expiryDate}
                onChange={(e) => setEditForm({ ...editForm, expiryDate: e.target.value })}
              />
              <NumericInput
                label="MRP (₹/pack)"
                allowDecimal
                value={editForm.mrpRupees}
                onValueChange={(v) => setEditForm({ ...editForm, mrpRupees: v })}
                className="font-mono"
              />
              <NumericInput
                label="PTR (₹/pack)"
                allowDecimal
                value={editForm.ptrRupees}
                onValueChange={(v) => setEditForm({ ...editForm, ptrRupees: v })}
                className="font-mono"
              />
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <NumericInput
                label={`${editForm.packUnitLabel || 'Strip'}s (×${Math.max(1, editForm.packSize)})`}
                value={
                  splitUnitsToPacksAndLoose(
                    editForm.targetQtyBaseUnits,
                    Math.max(1, editForm.packSize)
                  ).packs
                }
                onValueChange={(packs) => {
                  const packSize = Math.max(1, editForm.packSize);
                  const loose = editForm.targetQtyBaseUnits % packSize;
                  setEditForm({
                    ...editForm,
                    targetQtyBaseUnits: Math.max(0, packs) * packSize + loose,
                  });
                }}
                className="font-mono font-bold"
              />
              <NumericInput
                label={`Loose ${editForm.looseUnitLabel || 'Tab'}s`}
                value={
                  splitUnitsToPacksAndLoose(
                    editForm.targetQtyBaseUnits,
                    Math.max(1, editForm.packSize)
                  ).loose
                }
                onValueChange={(loose) => {
                  const packSize = Math.max(1, editForm.packSize);
                  const packs = Math.floor(editForm.targetQtyBaseUnits / packSize);
                  setEditForm({
                    ...editForm,
                    targetQtyBaseUnits: packs * packSize + Math.max(0, loose),
                  });
                }}
                className="font-mono font-bold"
              />
              <NumericInput
                label="Qty (Base Units)"
                value={editForm.targetQtyBaseUnits}
                onValueChange={(v) =>
                  setEditForm({
                    ...editForm,
                    targetQtyBaseUnits: Math.max(0, v),
                  })
                }
                className="font-mono font-bold"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Quick Per-Medicine Add Stock & Manual Tally Modal */}
      <Modal
        open={quickTallyOpen}
        onClose={() => setQuickTallyOpen(false)}
        title={`Quick Stock-In & Manual Tally — ${quickTallyEntry?.item.name ?? ''}`}
        subtitle={
          quickTallyEntry
            ? `${quickTallyEntry.item.composition} · 1 ${quickTallyEntry.item.packUnitLabel} = ${quickTallyEntry.item.packSize} ${quickTallyEntry.item.looseUnitLabel}s`
            : undefined
        }
        maxWidthClass="max-w-xl"
      >
        {quickTallyEntry && quickTallyPreview && (
          <form onSubmit={handleSaveQuickTally} className="space-y-4">
            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-surface-container-low border border-slate-200">
              <button
                type="button"
                onClick={() =>
                  setQuickTallyForm((f) => ({
                    ...f,
                    mode: 'ADD',
                    packs: 0,
                    looseUnits: 0,
                  }))
                }
                className={`h-9 rounded-md text-xs font-bold transition-colors ${
                  quickTallyForm.mode === 'ADD'
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                + Add New Stock ({quickTallyEntry.item.packUnitLabel}s / {quickTallyEntry.item.looseUnitLabel}s)
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetBatch =
                    quickTallyEntry.batches.find((b) => b.id === quickTallyForm.batchId) ??
                    quickTallyEntry.batches[0];
                  const split = splitUnitsToPacksAndLoose(
                    targetBatch?.qtyOnHandBaseUnits ?? 0,
                    quickTallyEntry.item.packSize
                  );
                  setQuickTallyForm((f) => ({
                    ...f,
                    mode: 'TALLY',
                    batchId: targetBatch?.id ?? f.batchId,
                    packs: split.packs,
                    looseUnits: split.loose,
                  }));
                }}
                className={`h-9 rounded-md text-xs font-bold transition-colors ${
                  quickTallyForm.mode === 'TALLY'
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                Manual Physical Tally (Shelf Count)
              </button>
            </div>

            {/* Batch selector */}
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Target Batch
              </label>
              <select
                value={quickTallyForm.batchId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  const batchObj = quickTallyEntry.batches.find((b) => b.id === nextId);
                  const split =
                    quickTallyForm.mode === 'TALLY' && batchObj
                      ? splitUnitsToPacksAndLoose(
                          batchObj.qtyOnHandBaseUnits,
                          quickTallyEntry.item.packSize
                        )
                      : null;
                  setQuickTallyForm((f) => ({
                    ...f,
                    batchId: nextId,
                    packs: split ? split.packs : f.packs,
                    looseUnits: split ? split.loose : f.looseUnits,
                  }));
                }}
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm font-mono"
              >
                {quickTallyEntry.batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.batchNo} · Exp {b.expiryDisplay} · On hand: {b.qtyOnHandBaseUnits}{' '}
                    {quickTallyEntry.item.looseUnitLabel}s (
                    {formatStockUnitsBreakdown(
                      b.qtyOnHandBaseUnits,
                      quickTallyEntry.item.packSize,
                      quickTallyEntry.item.packUnitLabel,
                      quickTallyEntry.item.looseUnitLabel
                    )}
                    )
                  </option>
                ))}
                {(quickTallyForm.mode === 'ADD' || quickTallyEntry.batches.length === 0) && (
                  <option value="__NEW__">+ Create New Batch Entry</option>
                )}
              </select>
            </div>

            {quickTallyForm.batchId === '__NEW__' && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-lg bg-surface-container-low border border-slate-200">
                <Input
                  label="Batch No"
                  placeholder="Auto if blank"
                  value={quickTallyForm.newBatchNo}
                  onChange={(e) =>
                    setQuickTallyForm({ ...quickTallyForm, newBatchNo: e.target.value })
                  }
                  className="font-mono uppercase"
                />
                <Input
                  label="Expiry Date"
                  type="date"
                  value={quickTallyForm.newExpiryDate}
                  onChange={(e) =>
                    setQuickTallyForm({ ...quickTallyForm, newExpiryDate: e.target.value })
                  }
                />
                <NumericInput
                  label="PTR (₹/pack)"
                  allowDecimal
                  value={quickTallyForm.newPtrRupees}
                  onValueChange={(v) =>
                    setQuickTallyForm({
                      ...quickTallyForm,
                      newPtrRupees: v,
                    })
                  }
                  className="font-mono"
                />
                <NumericInput
                  label="MRP (₹/pack)"
                  allowDecimal
                  value={quickTallyForm.newMrpRupees}
                  onValueChange={(v) =>
                    setQuickTallyForm({
                      ...quickTallyForm,
                      newMrpRupees: v,
                    })
                  }
                  className="font-mono"
                />
              </div>
            )}

            {/* Strips + Loose Tablets Entry + Quick Presets */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <NumericInput
                  label={`${quickTallyForm.mode === 'ADD' ? 'Add' : 'Counted'} ${quickTallyEntry.item.packUnitLabel}s (×${quickTallyPreview.packSize})`}
                  value={quickTallyForm.packs}
                  onValueChange={(v) =>
                    setQuickTallyForm({
                      ...quickTallyForm,
                      packs: v,
                    })
                  }
                  className="font-mono font-bold text-base"
                />
                <div className="flex flex-wrap gap-1">
                  {[10, 25, 50, 100].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() =>
                        setQuickTallyForm((f) => ({ ...f, packs: Math.max(0, f.packs) + n }))
                      }
                      className="px-2 py-0.5 rounded bg-surface-container-low hover:bg-slate-200 border border-slate-200 font-mono text-[11px] font-semibold"
                    >
                      +{n} {quickTallyEntry.item.packUnitLabel}s
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <NumericInput
                  label={`${quickTallyForm.mode === 'ADD' ? 'Add' : 'Counted'} Loose ${quickTallyEntry.item.looseUnitLabel}s`}
                  value={quickTallyForm.looseUnits}
                  onValueChange={(v) =>
                    setQuickTallyForm({
                      ...quickTallyForm,
                      looseUnits: v,
                    })
                  }
                  className="font-mono font-bold text-base"
                />
                <div className="flex flex-wrap gap-1">
                  {[5, 10, 20, 50].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() =>
                        setQuickTallyForm((f) => ({
                          ...f,
                          looseUnits: Math.max(0, f.looseUnits) + n,
                        }))
                      }
                      className="px-2 py-0.5 rounded bg-surface-container-low hover:bg-slate-200 border border-slate-200 font-mono text-[11px] font-semibold"
                    >
                      +{n} {quickTallyEntry.item.looseUnitLabel}s
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Live Instant Tally Preview */}
            <div className="p-3 rounded-lg bg-surface-container-low border border-slate-200 grid grid-cols-3 gap-2 text-center">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  Current Batch
                </div>
                <div className="font-mono text-sm font-bold text-on-surface mt-0.5">
                  {quickTallyPreview.currentBatchUnits} {quickTallyEntry.item.looseUnitLabel}s
                </div>
                <div className="text-[10px] font-mono text-on-surface-variant">
                  {formatStockUnitsBreakdown(
                    quickTallyPreview.currentBatchUnits,
                    quickTallyPreview.packSize,
                    quickTallyEntry.item.packUnitLabel,
                    quickTallyEntry.item.looseUnitLabel
                  )}
                </div>
              </div>
              <div className="border-x border-slate-200 px-2">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  Tally Delta
                </div>
                <div
                  className={`font-mono text-sm font-bold mt-0.5 ${
                    quickTallyPreview.deltaUnits > 0
                      ? 'text-status-emerald-text'
                      : quickTallyPreview.deltaUnits < 0
                        ? 'text-status-crimson-text'
                        : 'text-on-surface-variant'
                  }`}
                >
                  {quickTallyPreview.deltaUnits >= 0 ? '+' : ''}
                  {quickTallyPreview.deltaUnits} {quickTallyEntry.item.looseUnitLabel}s
                </div>
                <div className="text-[10px] font-mono text-on-surface-variant">
                  {quickTallyForm.mode === 'ADD' ? 'Adding to batch' : 'Shelf variance'}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                  New Total
                </div>
                <div className="font-mono text-sm font-bold text-primary mt-0.5">
                  {quickTallyPreview.newBatchUnits} {quickTallyEntry.item.looseUnitLabel}s
                </div>
                <div className="text-[10px] font-mono text-on-surface-variant">
                  {formatStockUnitsBreakdown(
                    quickTallyPreview.newBatchUnits,
                    quickTallyPreview.packSize,
                    quickTallyEntry.item.packUnitLabel,
                    quickTallyEntry.item.looseUnitLabel
                  )}
                </div>
              </div>
            </div>

            <Input
              label="Tally / Stock Note (optional)"
              placeholder={
                quickTallyForm.mode === 'ADD'
                  ? 'e.g. Received 50 strips on evening delivery'
                  : 'e.g. Verified physical shelf count'
              }
              value={quickTallyForm.reason}
              onChange={(e) => setQuickTallyForm({ ...quickTallyForm, reason: e.target.value })}
            />

            <div className="flex justify-end gap-2 pt-1">
              <Button variant="secondary" onClick={() => setQuickTallyOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" icon={<PackagePlus className="w-4 h-4" />}>
                {quickTallyForm.mode === 'ADD' ? 'Add Stock & Tally' : 'Save Manual Tally'}
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Delete Item Confirmation */}
      <Modal
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="Delete Medicine from Inventory?"
        subtitle={selectedEntry?.item.name}
        maxWidthClass="max-w-sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={async () => {
                if (!selectedEntry) return;
                await deleteItemRecord(selectedEntry.item.id);
                setSelectedItemId(null);
                setDeleteConfirmOpen(false);
                pushToast({
                  kind: 'info',
                  title: `Deleted ${selectedEntry.item.name}`,
                });
              }}
            >
              Delete Permanently
            </Button>
          </>
        }
      >
        <p className="text-sm text-on-surface-variant">
          This removes the item, its batches, and its local stock records. If you want to keep history and just stop billing it, use <strong>Keep Out of Stock</strong> instead.
        </p>
      </Modal>
    </div>
  );
};
