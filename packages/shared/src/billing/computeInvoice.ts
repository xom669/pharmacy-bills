import { amountInWords } from './amountInWords.js';
import type {
  DiscountMode,
  DrugSchedule,
  GstSlabSummary,
  InvoiceLineRecord,
  PaymentMode,
  PaymentSplit,
} from '../types/domain.js';

export interface ComputeLineInput {
  lineId: string;
  itemId?: string;
  batchId?: string;
  itemName: string;
  composition?: string;
  manufacturer?: string;
  hsnCode?: string;
  schedule?: DrugSchedule;
  rackLocation?: string;
  batchNo?: string;
  expiryDisplay?: string;
  qtyUnits: number;
  packSize: number;
  isLoose: boolean;
  unitLabel?: string;
  unitMrpPaise: number;
  ptrPerBaseUnitPaise?: number;
  discountPctBps: number;
  gstRateBps: number;
  isCustomCharge?: boolean;
}

export interface ComputeInvoiceInput {
  lines: ComputeLineInput[];
  discountMode: DiscountMode;
  flatDiscountValue: number; // bps if FLAT_PERCENT, paise if FLAT_AMOUNT
  isIgst?: boolean;
  paymentMode: PaymentMode;
  paymentSplit?: Partial<PaymentSplit>;
  cashTenderedPaise?: number;
}

export interface ComputedInvoiceResult {
  lines: InvoiceLineRecord[];
  grossSubtotalPaise: number;
  totalDiscountPaise: number;
  netTaxablePaise: number;
  totalCgstPaise: number;
  totalSgstPaise: number;
  totalIgstPaise: number;
  totalTaxPaise: number;
  netBeforeRoundPaise: number;
  roundOffPaise: number;
  netPayablePaise: number;
  totalCogsPaise: number;
  grossProfitPaise: number;
  gstSlabs: GstSlabSummary[];
  amountInWords: string;
  paymentSplit: PaymentSplit;
  cashTenderedPaise: number;
  changeDuePaise: number;
  hasScheduleH: boolean;
  totalBaseUnits: number;
  averageDiscountBps: number;
}

/**
 * Pure integer-paise pharmacy invoice calculation engine.
 * MRP is tax-inclusive: taxable = line_net / (1 + gst%), tax = line_net - taxable.
 * Flat discounts are distributed proportionally across lines (residue on last non-zero line).
 */
export function computeInvoice(input: ComputeInvoiceInput): ComputedInvoiceResult {
  const isIgst = Boolean(input.isIgst);

  // 1. Compute line gross values in integer paise
  const preLines = input.lines.map((line) => {
    const safeQty = Math.max(0, Math.round(line.qtyUnits));
    const safePack = Math.max(1, Math.round(line.packSize || 1));
    const safeMrp = Math.max(0, Math.round(line.unitMrpPaise));
    const safePtrPerBase = Math.max(0, Math.round(line.ptrPerBaseUnitPaise ?? 0));
    const safeGstBps = Math.max(0, Math.round(line.gstRateBps));
    const safeDiscBps = Math.max(0, Math.min(10000, Math.round(line.discountPctBps)));

    const isCustomCharge = Boolean(line.isCustomCharge);
    const baseUnitsDeducted = isCustomCharge
      ? 0
      : line.isLoose
        ? safeQty
        : safeQty * safePack;

    const lineGrossPaise = isCustomCharge
      ? safeQty * safeMrp
      : line.isLoose
        ? Math.round((safeQty * safeMrp) / safePack)
        : safeQty * safeMrp;

    const effectiveUnitMrpPaise = isCustomCharge
      ? safeMrp
      : line.isLoose
        ? Math.round(safeMrp / safePack)
        : safeMrp;

    return {
      ...line,
      safeQty,
      safePack,
      safeMrp,
      safePtrPerBase,
      safeGstBps,
      safeDiscBps,
      isCustomCharge,
      baseUnitsDeducted,
      lineGrossPaise,
      effectiveUnitMrpPaise,
    };
  });

  const grossSubtotalPaise = preLines.reduce((sum, l) => sum + l.lineGrossPaise, 0);

  // 2. Distribute discounts (mutually exclusive: PER_ITEM vs FLAT_PERCENT / FLAT_AMOUNT)
  const lineDiscounts: number[] = new Array(preLines.length).fill(0);

  if (input.discountMode === 'PER_ITEM') {
    for (let i = 0; i < preLines.length; i++) {
      const l = preLines[i]!;
      lineDiscounts[i] = Math.round((l.lineGrossPaise * l.safeDiscBps) / 10000);
    }
  } else {
    const rawTotalFlat =
      input.discountMode === 'FLAT_PERCENT'
        ? Math.round((grossSubtotalPaise * Math.max(0, Math.min(10000, Math.round(input.flatDiscountValue)))) / 10000)
        : Math.max(0, Math.round(input.flatDiscountValue));

    const targetFlatDiscount = Math.min(grossSubtotalPaise, rawTotalFlat);

    if (grossSubtotalPaise > 0 && targetFlatDiscount > 0) {
      let distributed = 0;
      let lastNonZeroIdx = -1;

      for (let i = 0; i < preLines.length; i++) {
        const g = preLines[i]!.lineGrossPaise;
        if (g > 0) {
          lastNonZeroIdx = i;
          const share = Math.floor((targetFlatDiscount * g) / grossSubtotalPaise);
          lineDiscounts[i] = share;
          distributed += share;
        }
      }

      if (lastNonZeroIdx >= 0) {
        const residue = targetFlatDiscount - distributed;
        lineDiscounts[lastNonZeroIdx] = Math.min(
          preLines[lastNonZeroIdx]!.lineGrossPaise,
          (lineDiscounts[lastNonZeroIdx] ?? 0) + residue
        );
      }
    }
  }

  // 3. Tax decomposition per line & slab aggregation
  const slabMap = new Map<
    number,
    {
      grossPaise: number;
      discountPaise: number;
      taxablePaise: number;
      taxPaise: number;
      netPaise: number;
    }
  >();

  let totalDiscountPaise = 0;
  let netTaxablePaise = 0;
  let netBeforeRoundPaise = 0;
  let totalCogsPaise = 0;
  let totalBaseUnits = 0;
  let hasScheduleH = false;

  const computedLines: InvoiceLineRecord[] = preLines.map((l, idx) => {
    const lineDiscountPaise = lineDiscounts[idx] ?? 0;
    const lineNetPaise = Math.max(0, l.lineGrossPaise - lineDiscountPaise);
    const taxablePaise = Math.round((lineNetPaise * 10000) / (10000 + l.safeGstBps));
    const lineTaxPaise = lineNetPaise - taxablePaise;

    const cgstPaise = isIgst ? 0 : Math.round(lineTaxPaise / 2);
    const sgstPaise = isIgst ? 0 : lineTaxPaise - cgstPaise;
    const igstPaise = isIgst ? lineTaxPaise : 0;

    const effectiveDiscountPctBps =
      l.lineGrossPaise > 0
        ? Math.round((lineDiscountPaise * 10000) / l.lineGrossPaise)
        : 0;

    const taxableUnitRatePaise =
      l.safeQty > 0 ? Math.round(taxablePaise / l.safeQty) : 0;

    const schedule: DrugSchedule = l.schedule ?? 'OTC';
    if (schedule === 'H' || schedule === 'H1' || schedule === 'NARCOTIC') {
      hasScheduleH = true;
    }

    totalDiscountPaise += lineDiscountPaise;
    netTaxablePaise += taxablePaise;
    netBeforeRoundPaise += lineNetPaise;
    totalCogsPaise += l.baseUnitsDeducted * l.safePtrPerBase;
    totalBaseUnits += l.baseUnitsDeducted;

    const existingSlab = slabMap.get(l.safeGstBps) ?? {
      grossPaise: 0,
      discountPaise: 0,
      taxablePaise: 0,
      taxPaise: 0,
      netPaise: 0,
    };
    existingSlab.grossPaise += l.lineGrossPaise;
    existingSlab.discountPaise += lineDiscountPaise;
    existingSlab.taxablePaise += taxablePaise;
    existingSlab.taxPaise += lineTaxPaise;
    existingSlab.netPaise += lineNetPaise;
    slabMap.set(l.safeGstBps, existingSlab);

    return {
      lineId: l.lineId,
      itemId: l.itemId,
      batchId: l.batchId,
      itemName: l.itemName,
      composition: l.composition ?? '',
      manufacturer: l.manufacturer ?? '',
      hsnCode: l.hsnCode ?? '3004',
      schedule,
      rackLocation: l.rackLocation ?? '-',
      batchNo: l.batchNo ?? '-',
      expiryDisplay: l.expiryDisplay ?? '-',
      qtyUnits: l.safeQty,
      packSize: l.safePack,
      isLoose: l.isLoose,
      unitLabel: l.unitLabel ?? (l.isLoose ? 'Tab' : 'Strip'),
      baseUnitsDeducted: l.baseUnitsDeducted,
      unitMrpPaise: l.safeMrp,
      effectiveUnitMrpPaise: l.effectiveUnitMrpPaise,
      ptrPerBaseUnitPaise: l.safePtrPerBase,
      discountPctBps: l.safeDiscBps,
      effectiveDiscountPctBps,
      lineGrossPaise: l.lineGrossPaise,
      lineDiscountPaise,
      lineNetPaise,
      gstRateBps: l.safeGstBps,
      taxablePaise,
      taxableUnitRatePaise,
      cgstPaise,
      sgstPaise,
      igstPaise,
      totalTaxPaise: lineTaxPaise,
      isCustomCharge: l.isCustomCharge,
    };
  });

  // 4. Build sorted slab summaries and reconcile CGST/SGST/IGST totals
  const gstSlabs: GstSlabSummary[] = Array.from(slabMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([gstRateBps, s]) => {
      const cgstPaise = isIgst ? 0 : Math.round(s.taxPaise / 2);
      const sgstPaise = isIgst ? 0 : s.taxPaise - cgstPaise;
      const igstPaise = isIgst ? s.taxPaise : 0;
      return {
        gstRateBps,
        gstRatePercent: gstRateBps / 100,
        grossPaise: s.grossPaise,
        discountPaise: s.discountPaise,
        taxablePaise: s.taxablePaise,
        cgstPaise,
        sgstPaise,
        igstPaise,
        totalTaxPaise: s.taxPaise,
        netPaise: s.netPaise,
      };
    });

  const totalCgstPaise = gstSlabs.reduce((sum, s) => sum + s.cgstPaise, 0);
  const totalSgstPaise = gstSlabs.reduce((sum, s) => sum + s.sgstPaise, 0);
  const totalIgstPaise = gstSlabs.reduce((sum, s) => sum + s.igstPaise, 0);
  const totalTaxPaise = totalCgstPaise + totalSgstPaise + totalIgstPaise;

  // 5. Round-off to nearest ₹1 (100 paise)
  const netPayableRupees = Math.round(netBeforeRoundPaise / 100);
  const netPayablePaise = netPayableRupees * 100;
  const roundOffPaise = netPayablePaise - netBeforeRoundPaise;

  // 6. Payment split & change due
  let paymentSplit: PaymentSplit;
  if (input.paymentMode === 'SPLIT' && input.paymentSplit) {
    paymentSplit = {
      cashPaise: Math.max(0, Math.round(input.paymentSplit.cashPaise ?? 0)),
      upiPaise: Math.max(0, Math.round(input.paymentSplit.upiPaise ?? 0)),
      cardPaise: Math.max(0, Math.round(input.paymentSplit.cardPaise ?? 0)),
      creditPaise: Math.max(0, Math.round(input.paymentSplit.creditPaise ?? 0)),
    };
  } else if (input.paymentMode === 'CASH') {
    paymentSplit = { cashPaise: netPayablePaise, upiPaise: 0, cardPaise: 0, creditPaise: 0 };
  } else if (input.paymentMode === 'UPI') {
    paymentSplit = { cashPaise: 0, upiPaise: netPayablePaise, cardPaise: 0, creditPaise: 0 };
  } else if (input.paymentMode === 'CARD') {
    paymentSplit = { cashPaise: 0, upiPaise: 0, cardPaise: netPayablePaise, creditPaise: 0 };
  } else {
    paymentSplit = { cashPaise: 0, upiPaise: 0, cardPaise: 0, creditPaise: netPayablePaise };
  }

  const cashTarget = paymentSplit.cashPaise;
  const cashTenderedPaise =
    input.cashTenderedPaise !== undefined
      ? Math.max(0, Math.round(input.cashTenderedPaise))
      : cashTarget;
  const changeDuePaise =
    cashTarget > 0 ? Math.max(0, cashTenderedPaise - cashTarget) : 0;

  const grossProfitPaise = netTaxablePaise - totalCogsPaise;
  const averageDiscountBps =
    grossSubtotalPaise > 0
      ? Math.round((totalDiscountPaise * 10000) / grossSubtotalPaise)
      : 0;

  return {
    lines: computedLines,
    grossSubtotalPaise,
    totalDiscountPaise,
    netTaxablePaise,
    totalCgstPaise,
    totalSgstPaise,
    totalIgstPaise,
    totalTaxPaise,
    netBeforeRoundPaise,
    roundOffPaise,
    netPayablePaise,
    totalCogsPaise,
    grossProfitPaise,
    gstSlabs,
    amountInWords: amountInWords(netPayablePaise),
    paymentSplit,
    cashTenderedPaise,
    changeDuePaise,
    hasScheduleH,
    totalBaseUnits,
    averageDiscountBps,
  };
}
