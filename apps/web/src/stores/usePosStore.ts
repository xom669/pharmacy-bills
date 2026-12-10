import { create } from 'zustand';
import {
  computeInvoice,
  type BatchRecord,
  type ComputedInvoiceResult,
  type DiscountMode,
  type DrugSchedule,
  type InvoiceRecord,
  type ItemMaster,
  type PaymentMode,
  type PaymentSplit,
} from '@medpulse/shared';

export interface PosDraftLine {
  lineId: string;
  itemId?: string;
  batchId?: string;
  itemName: string;
  composition: string;
  manufacturer: string;
  hsnCode: string;
  schedule: DrugSchedule;
  rackLocation: string;
  batchNo: string;
  expiryDate: string;
  expiryDisplay: string;
  qtyUnits: number;
  packSize: number;
  isLoose: boolean;
  packUnitLabel: string;
  looseUnitLabel: string;
  unitMrpPaise: number;
  ptrPerBaseUnitPaise: number;
  discountPctBps: number;
  gstRateBps: number;
  isCustomCharge: boolean;
}

interface PosState {
  draftId: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerAge?: number;
  customerSex?: 'M' | 'F' | 'O';
  doctorName: string;
  discountMode: DiscountMode;
  flatDiscountValue: number;
  isIgst: boolean;
  paymentMode: PaymentMode;
  paymentSplit: PaymentSplit;
  cashTenderedPaise?: number;
  lines: PosDraftLine[];
  selectedLineId: string | null;
  focusQtyLineId: string | null;

  setCustomer: (patch: {
    customerId?: string;
    customerName?: string;
    customerPhone?: string;
    customerAge?: number;
    customerSex?: 'M' | 'F' | 'O';
  }) => void;
  setDoctorName: (name: string) => void;
  setDiscountMode: (mode: DiscountMode) => void;
  setFlatDiscountValue: (val: number) => void;
  setIsIgst: (val: boolean) => void;
  setPaymentMode: (mode: PaymentMode) => void;
  setPaymentSplit: (split: PaymentSplit) => void;
  setCashTenderedPaise: (paise: number | undefined) => void;

  addItemBatchLine: (item: ItemMaster, batch: BatchRecord, maxDiscountBps: number) => string;
  addCustomChargeLine: (name: string, amountPaise: number, gstRateBps: number) => string;
  updateLineQty: (lineId: string, qty: number) => void;
  toggleLineLoose: (lineId: string) => void;
  updateLineBatch: (lineId: string, batch: BatchRecord, packSize: number) => void;
  updateLineDiscount: (lineId: string, discountPctBps: number, maxDiscountBps: number) => void;
  removeLine: (lineId: string) => void;
  selectLine: (lineId: string | null) => void;
  moveSelection: (delta: -1 | 1) => void;
  clearFocusQtyFlag: () => void;
  resetDraft: (defaultIgst?: boolean) => void;
  loadFromPayload: (payload: Omit<PosDraftSnapshot, 'draftId'>) => void;
  exportSnapshot: () => PosDraftSnapshot;
  compute: () => ComputedInvoiceResult;
}

export interface PosDraftSnapshot {
  draftId: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerAge?: number;
  customerSex?: 'M' | 'F' | 'O';
  doctorName: string;
  discountMode: DiscountMode;
  flatDiscountValue: number;
  isIgst: boolean;
  paymentMode: PaymentMode;
  paymentSplit: PaymentSplit;
  cashTenderedPaise?: number;
  lines: PosDraftLine[];
}

function emptyPaymentSplit(): PaymentSplit {
  return { cashPaise: 0, upiPaise: 0, cardPaise: 0, creditPaise: 0 };
}

export const usePosStore = create<PosState>((set, get) => ({
  draftId: crypto.randomUUID(),
  customerId: undefined,
  customerName: 'Walk-in Customer',
  customerPhone: '',
  customerAge: undefined,
  customerSex: undefined,
  doctorName: '',
  discountMode: 'PER_ITEM',
  flatDiscountValue: 0,
  isIgst: false,
  paymentMode: 'CASH',
  paymentSplit: emptyPaymentSplit(),
  cashTenderedPaise: undefined,
  lines: [],
  selectedLineId: null,
  focusQtyLineId: null,

  setCustomer: (patch) => set((s) => ({ ...s, ...patch })),
  setDoctorName: (doctorName) => set({ doctorName }),
  setDiscountMode: (discountMode) =>
    set((s) => ({
      discountMode,
      flatDiscountValue: discountMode === 'PER_ITEM' ? 0 : s.flatDiscountValue,
      lines:
        discountMode === 'PER_ITEM'
          ? s.lines
          : s.lines.map((l) => ({ ...l, discountPctBps: 0 })),
    })),
  setFlatDiscountValue: (flatDiscountValue) => set({ flatDiscountValue }),
  setIsIgst: (isIgst) => set({ isIgst }),
  setPaymentMode: (paymentMode) => set({ paymentMode }),
  setPaymentSplit: (paymentSplit) => set({ paymentSplit }),
  setCashTenderedPaise: (cashTenderedPaise) => set({ cashTenderedPaise }),

  addItemBatchLine: (item, batch, maxDiscountBps) => {
    const existing = get().lines.find(
      (l) => !l.isCustomCharge && l.itemId === item.id && l.batchId === batch.id
    );
    if (existing) {
      set((s) => ({
        lines: s.lines.map((l) =>
          l.lineId === existing.lineId ? { ...l, qtyUnits: l.qtyUnits + 1 } : l
        ),
        selectedLineId: existing.lineId,
        focusQtyLineId: existing.lineId,
      }));
      return existing.lineId;
    }

    const lineId = crypto.randomUUID();
    const cappedDisc = Math.min(item.defaultDiscountBps, maxDiscountBps);
    const newLine: PosDraftLine = {
      lineId,
      itemId: item.id,
      batchId: batch.id,
      itemName: item.name,
      composition: item.composition,
      manufacturer: item.manufacturer,
      hsnCode: item.hsnCode,
      schedule: item.schedule,
      rackLocation: item.rackLocation,
      batchNo: batch.batchNo,
      expiryDate: batch.expiryDate,
      expiryDisplay: batch.expiryDisplay,
      qtyUnits: 1,
      packSize: item.packSize,
      isLoose: false,
      packUnitLabel: item.packUnitLabel,
      looseUnitLabel: item.looseUnitLabel,
      unitMrpPaise: batch.mrpPaise,
      ptrPerBaseUnitPaise: Math.round(batch.ptrPaise / Math.max(1, item.packSize)),
      discountPctBps: get().discountMode === 'PER_ITEM' ? cappedDisc : 0,
      gstRateBps: item.gstRateBps,
      isCustomCharge: false,
    };

    set((s) => ({
      lines: [...s.lines, newLine],
      selectedLineId: lineId,
      focusQtyLineId: lineId,
    }));
    return lineId;
  },

  addCustomChargeLine: (name, amountPaise, gstRateBps) => {
    const lineId = crypto.randomUUID();
    const newLine: PosDraftLine = {
      lineId,
      itemName: name,
      composition: 'Custom Service / Charge',
      manufacturer: '-',
      hsnCode: '9997',
      schedule: 'OTC',
      rackLocation: '-',
      batchNo: '-',
      expiryDate: '2099-12-31',
      expiryDisplay: '-',
      qtyUnits: 1,
      packSize: 1,
      isLoose: false,
      packUnitLabel: 'Unit',
      looseUnitLabel: 'Unit',
      unitMrpPaise: Math.max(0, Math.round(amountPaise)),
      ptrPerBaseUnitPaise: 0,
      discountPctBps: 0,
      gstRateBps,
      isCustomCharge: true,
    };
    set((s) => ({
      lines: [...s.lines, newLine],
      selectedLineId: lineId,
    }));
    return lineId;
  },

  updateLineQty: (lineId, qty) =>
    set((s) => ({
      lines: s.lines.map((l) =>
        l.lineId === lineId ? { ...l, qtyUnits: Math.max(1, Math.round(qty)) } : l
      ),
    })),

  toggleLineLoose: (lineId) =>
    set((s) => ({
      lines: s.lines.map((l) =>
        l.lineId === lineId && !l.isCustomCharge && l.packSize > 1
          ? { ...l, isLoose: !l.isLoose }
          : l
      ),
    })),

  updateLineBatch: (lineId, batch, packSize) =>
    set((s) => ({
      lines: s.lines.map((l) =>
        l.lineId === lineId
          ? {
              ...l,
              batchId: batch.id,
              batchNo: batch.batchNo,
              expiryDate: batch.expiryDate,
              expiryDisplay: batch.expiryDisplay,
              unitMrpPaise: batch.mrpPaise,
              ptrPerBaseUnitPaise: Math.round(batch.ptrPaise / Math.max(1, packSize)),
            }
          : l
      ),
    })),

  updateLineDiscount: (lineId, discountPctBps, maxDiscountBps) =>
    set((s) => ({
      lines: s.lines.map((l) =>
        l.lineId === lineId
          ? {
              ...l,
              discountPctBps: Math.max(0, Math.min(maxDiscountBps, discountPctBps)),
            }
          : l
      ),
    })),

  removeLine: (lineId) =>
    set((s) => {
      const idx = s.lines.findIndex((l) => l.lineId === lineId);
      const next = s.lines.filter((l) => l.lineId !== lineId);
      const nextSelected =
        next.length === 0
          ? null
          : (next[Math.min(idx, next.length - 1)]?.lineId ?? null);
      return { lines: next, selectedLineId: nextSelected };
    }),

  selectLine: (selectedLineId) => set({ selectedLineId }),

  moveSelection: (delta) =>
    set((s) => {
      if (s.lines.length === 0) return s;
      const curIdx = s.lines.findIndex((l) => l.lineId === s.selectedLineId);
      if (curIdx === -1) return { selectedLineId: s.lines[0]!.lineId };
      const nextIdx = Math.max(0, Math.min(s.lines.length - 1, curIdx + delta));
      return { selectedLineId: s.lines[nextIdx]!.lineId };
    }),

  clearFocusQtyFlag: () => set({ focusQtyLineId: null }),

  resetDraft: (defaultIgst = false) =>
    set({
      draftId: crypto.randomUUID(),
      customerId: undefined,
      customerName: 'Walk-in Customer',
      customerPhone: '',
      customerAge: undefined,
      customerSex: undefined,
      doctorName: '',
      discountMode: 'PER_ITEM',
      flatDiscountValue: 0,
      isIgst: defaultIgst,
      paymentMode: 'CASH',
      paymentSplit: emptyPaymentSplit(),
      cashTenderedPaise: undefined,
      lines: [],
      selectedLineId: null,
      focusQtyLineId: null,
    }),

  loadFromPayload: (payload) =>
    set({
      draftId: crypto.randomUUID(),
      ...payload,
      selectedLineId: payload.lines[0]?.lineId ?? null,
      focusQtyLineId: null,
    }),

  exportSnapshot: () => {
    const s = get();
    return {
      draftId: s.draftId,
      customerId: s.customerId,
      customerName: s.customerName,
      customerPhone: s.customerPhone,
      customerAge: s.customerAge,
      customerSex: s.customerSex,
      doctorName: s.doctorName,
      discountMode: s.discountMode,
      flatDiscountValue: s.flatDiscountValue,
      isIgst: s.isIgst,
      paymentMode: s.paymentMode,
      paymentSplit: s.paymentSplit,
      cashTenderedPaise: s.cashTenderedPaise,
      lines: s.lines,
    };
  },

  compute: () => {
    const s = get();
    return computeInvoice({
      discountMode: s.discountMode,
      flatDiscountValue: s.flatDiscountValue,
      isIgst: s.isIgst,
      paymentMode: s.paymentMode,
      paymentSplit: s.paymentSplit,
      cashTenderedPaise: s.cashTenderedPaise,
      lines: s.lines.map((l) => ({
        lineId: l.lineId,
        itemId: l.itemId,
        batchId: l.batchId,
        itemName: l.itemName,
        composition: l.composition,
        manufacturer: l.manufacturer,
        hsnCode: l.hsnCode,
        schedule: l.schedule,
        rackLocation: l.rackLocation,
        batchNo: l.batchNo,
        expiryDisplay: l.expiryDisplay,
        qtyUnits: l.qtyUnits,
        packSize: l.packSize,
        isLoose: l.isLoose,
        unitLabel: l.isLoose ? l.looseUnitLabel : l.packUnitLabel,
        unitMrpPaise: l.unitMrpPaise,
        ptrPerBaseUnitPaise: l.ptrPerBaseUnitPaise,
        discountPctBps: l.discountPctBps,
        gstRateBps: l.gstRateBps,
        isCustomCharge: l.isCustomCharge,
      })),
    });
  },
}));

export function buildDraftInvoiceRecord(
  snapshot: PosDraftSnapshot,
  computed: ComputedInvoiceResult,
  invoiceNo: string,
  settings: {
    pharmacyId: string;
    counterId: string;
    activeUser: { name: string };
    profile: InvoiceRecord['pharmacySnapshot'];
  }
): InvoiceRecord {
  return {
    id: snapshot.draftId,
    pharmacyId: settings.pharmacyId,
    counterId: settings.counterId,
    invoiceNo,
    status: 'DRAFT',
    createdAt: new Date().toISOString(),
    createdBy: settings.activeUser.name,
    pharmacySnapshot: settings.profile,
    customerId: snapshot.customerId,
    customerName: snapshot.customerName || 'Walk-in Customer',
    customerPhone: snapshot.customerPhone || '',
    customerAge: snapshot.customerAge,
    customerSex: snapshot.customerSex,
    doctorName: snapshot.doctorName || undefined,
    discountMode: snapshot.discountMode,
    flatDiscountValue: snapshot.flatDiscountValue,
    isIgst: snapshot.isIgst,
    paymentMode: snapshot.paymentMode,
    paymentSplit: computed.paymentSplit,
    cashTenderedPaise: computed.cashTenderedPaise,
    changeDuePaise: computed.changeDuePaise,
    lines: computed.lines,
    grossSubtotalPaise: computed.grossSubtotalPaise,
    totalDiscountPaise: computed.totalDiscountPaise,
    netTaxablePaise: computed.netTaxablePaise,
    totalCgstPaise: computed.totalCgstPaise,
    totalSgstPaise: computed.totalSgstPaise,
    totalIgstPaise: computed.totalIgstPaise,
    totalTaxPaise: computed.totalTaxPaise,
    netBeforeRoundPaise: computed.netBeforeRoundPaise,
    roundOffPaise: computed.roundOffPaise,
    netPayablePaise: computed.netPayablePaise,
    totalCogsPaise: computed.totalCogsPaise,
    grossProfitPaise: computed.grossProfitPaise,
    gstSlabs: computed.gstSlabs,
    amountInWords: computed.amountInWords,
    hasScheduleH: computed.hasScheduleH,
  };
}
