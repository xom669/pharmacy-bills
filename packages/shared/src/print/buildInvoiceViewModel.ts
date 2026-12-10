import { formatInr, formatInrNumber } from '../billing/amountInWords.js';
import type {
  InvoiceRecord,
  PharmacyNameFont,
  PrintFormatOptions,
} from '../types/domain.js';

export interface InvoiceViewModelLine {
  sl: number;
  lineId: string;
  itemName: string;
  composition: string;
  manufacturer: string;
  hsnCode: string;
  batchNo: string;
  expiryDisplay: string;
  qtyDisplay: string;
  mrpFormatted: string;
  taxableRateFormatted: string;
  discPercentFormatted: string;
  gstPercentFormatted: string;
  sgstPercentFormatted: string;
  cgstPercentFormatted: string;
  igstPercentFormatted: string;
  taxableFormatted: string;
  netAmountFormatted: string;
  isCustomCharge: boolean;
}

export interface InvoiceViewModelSlab {
  gstRatePercent: number;
  label: string;
  grossFormatted: string;
  discountFormatted: string;
  taxableFormatted: string;
  sgstRateFormatted: string;
  cgstRateFormatted: string;
  sgstFormatted: string;
  cgstFormatted: string;
  igstFormatted: string;
  totalTaxFormatted: string;
  netFormatted: string;
}

export interface InvoiceViewModel {
  invoiceId: string;
  invoiceNo: string;
  counterId: string;
  isDraft: boolean;
  isVoid: boolean;
  isDuplicateCopy: boolean;
  copyLabel: string;
  watermarkText: string | null;
  dateFormatted: string;
  timeFormatted: string;
  dateTimeFormatted: string;
  pharmacy: {
    name: string;
    nameFontFamily?: PharmacyNameFont;
    address: string;
    phone: string;
    dlNo: string;
    gstin: string;
    stateName: string;
    logoDataUrl?: string;
    upiId?: string;
    termsAndConditions: string;
  };
  customer: {
    name: string;
    phone: string;
    ageSexDisplay: string;
    address: string;
    dlNo: string;
    gstin: string;
    doctorName: string;
  };
  paymentModeLabel: string;
  isIgst: boolean;
  lines: InvoiceViewModelLine[];
  slabs: InvoiceViewModelSlab[];
  totals: {
    itemCount: number;
    grossSubtotalPaise: number;
    grossSubtotalFormatted: string;
    totalDiscountPaise: number;
    totalDiscountFormatted: string;
    netTaxablePaise: number;
    netTaxableFormatted: string;
    totalCgstPaise: number;
    totalCgstFormatted: string;
    totalSgstPaise: number;
    totalSgstFormatted: string;
    totalIgstPaise: number;
    totalIgstFormatted: string;
    totalTaxPaise: number;
    totalTaxFormatted: string;
    roundOffPaise: number;
    roundOffFormatted: string;
    netPayablePaise: number;
    netPayableFormatted: string;
    cashTenderedFormatted: string;
    changeDueFormatted: string;
    creditDueFormatted: string;
    amountInWords: string;
  };
  upiUri: string | null;
}

export function buildInvoiceViewModel(
  invoice: InvoiceRecord,
  options?: Partial<PrintFormatOptions> & { isReprint?: boolean }
): InvoiceViewModel {
  const dt = new Date(invoice.createdAt);
  const dateFormatted = dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeFormatted = dt.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const isDraft = invoice.status === 'DRAFT' || invoice.status === 'ON_HOLD';
  const isVoid = invoice.status === 'VOID';
  const isReprint = Boolean(options?.isReprint);

  let copyLabel = '';
  if (options?.copyLabel && options.copyLabel !== 'NONE') {
    copyLabel = options.copyLabel;
  } else if (isReprint) {
    copyLabel = 'DUPLICATE';
  }

  let watermarkText: string | null = null;
  if (isDraft) {
    watermarkText = 'DRAFT – NOT A TAX INVOICE';
  } else if (isVoid) {
    watermarkText = 'VOID – CANCELLED';
  }

  const lines: InvoiceViewModelLine[] = invoice.lines.map((line, idx) => {
    const gstPct = line.gstRateBps / 100;
    const halfPct = gstPct / 2;
    const qtyUnitText = line.isCustomCharge
      ? `${line.qtyUnits}`
      : line.isLoose
        ? `${line.qtyUnits} ${line.unitLabel}`
        : `${line.qtyUnits} ${line.unitLabel} (${line.baseUnitsDeducted})`;

    return {
      sl: idx + 1,
      lineId: line.lineId,
      itemName: line.itemName,
      composition: line.composition,
      manufacturer: line.manufacturer,
      hsnCode: line.hsnCode,
      batchNo: line.batchNo,
      expiryDisplay: line.expiryDisplay,
      qtyDisplay: qtyUnitText,
      mrpFormatted: formatInrNumber(line.effectiveUnitMrpPaise),
      taxableRateFormatted: formatInrNumber(line.taxableUnitRatePaise),
      discPercentFormatted: `${(line.effectiveDiscountPctBps / 100).toFixed(1)}%`,
      gstPercentFormatted: `${gstPct.toFixed(0)}%`,
      sgstPercentFormatted: invoice.isIgst ? '0%' : `${halfPct}%`,
      cgstPercentFormatted: invoice.isIgst ? '0%' : `${halfPct}%`,
      igstPercentFormatted: invoice.isIgst ? `${gstPct}%` : '0%',
      taxableFormatted: formatInrNumber(line.taxablePaise),
      netAmountFormatted: formatInrNumber(line.lineNetPaise),
      isCustomCharge: line.isCustomCharge,
    };
  });

  const slabs: InvoiceViewModelSlab[] = invoice.gstSlabs.map((slab) => {
    const halfPct = slab.gstRatePercent / 2;
    return {
      gstRatePercent: slab.gstRatePercent,
      label: `${slab.gstRatePercent}%`,
      grossFormatted: formatInrNumber(slab.grossPaise),
      discountFormatted: formatInrNumber(slab.discountPaise),
      taxableFormatted: formatInrNumber(slab.taxablePaise),
      sgstRateFormatted: `${halfPct}%`,
      cgstRateFormatted: `${halfPct}%`,
      sgstFormatted: formatInrNumber(slab.sgstPaise),
      cgstFormatted: formatInrNumber(slab.cgstPaise),
      igstFormatted: formatInrNumber(slab.igstPaise),
      totalTaxFormatted: formatInrNumber(slab.totalTaxPaise),
      netFormatted: formatInrNumber(slab.netPaise),
    };
  });

  const ageSexParts: string[] = [];
  if (invoice.customerAge !== undefined && invoice.customerAge > 0) {
    ageSexParts.push(`${invoice.customerAge}Y`);
  }
  if (invoice.customerSex) {
    ageSexParts.push(invoice.customerSex);
  }

  const upiId = invoice.pharmacySnapshot.upiId?.trim();
  const upiUri =
    upiId && invoice.netPayablePaise > 0
      ? `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(invoice.pharmacySnapshot.name)}&am=${(invoice.netPayablePaise / 100).toFixed(2)}&cu=INR&tn=${encodeURIComponent(invoice.invoiceNo)}`
      : null;

  const roundOffSign = invoice.roundOffPaise >= 0 ? '+' : '-';
  const roundOffFormatted = `${roundOffSign}${formatInr(Math.abs(invoice.roundOffPaise))}`;

  return {
    invoiceId: invoice.id,
    invoiceNo: invoice.invoiceNo,
    counterId: invoice.counterId,
    isDraft,
    isVoid,
    isDuplicateCopy: isReprint,
    copyLabel,
    watermarkText,
    dateFormatted,
    timeFormatted,
    dateTimeFormatted: `${dateFormatted} ${timeFormatted}`,
    pharmacy: {
      name: invoice.pharmacySnapshot.name,
      nameFontFamily: invoice.pharmacySnapshot.nameFontFamily,
      address: invoice.pharmacySnapshot.address,
      phone: invoice.pharmacySnapshot.phone,
      dlNo: invoice.pharmacySnapshot.dlNo,
      gstin: invoice.pharmacySnapshot.gstin,
      stateName: invoice.pharmacySnapshot.stateName,
      logoDataUrl: invoice.pharmacySnapshot.logoDataUrl,
      upiId: invoice.pharmacySnapshot.upiId,
      termsAndConditions: invoice.pharmacySnapshot.termsAndConditions,
    },
    customer: {
      name: invoice.customerName || 'Walk-in Customer',
      phone: invoice.customerPhone || '',
      ageSexDisplay: ageSexParts.join(' / '),
      address: invoice.customerAddress || '',
      dlNo: invoice.customerDlNo || '',
      gstin: invoice.customerGstin || '',
      doctorName: invoice.doctorName || '',
    },
    paymentModeLabel: invoice.paymentMode,
    isIgst: invoice.isIgst,
    lines,
    slabs,
    totals: {
      itemCount: invoice.lines.length,
      grossSubtotalPaise: invoice.grossSubtotalPaise,
      grossSubtotalFormatted: formatInr(invoice.grossSubtotalPaise),
      totalDiscountPaise: invoice.totalDiscountPaise,
      totalDiscountFormatted: formatInr(invoice.totalDiscountPaise),
      netTaxablePaise: invoice.netTaxablePaise,
      netTaxableFormatted: formatInr(invoice.netTaxablePaise),
      totalCgstPaise: invoice.totalCgstPaise,
      totalCgstFormatted: formatInr(invoice.totalCgstPaise),
      totalSgstPaise: invoice.totalSgstPaise,
      totalSgstFormatted: formatInr(invoice.totalSgstPaise),
      totalIgstPaise: invoice.totalIgstPaise,
      totalIgstFormatted: formatInr(invoice.totalIgstPaise),
      totalTaxPaise: invoice.totalTaxPaise,
      totalTaxFormatted: formatInr(invoice.totalTaxPaise),
      roundOffPaise: invoice.roundOffPaise,
      roundOffFormatted,
      netPayablePaise: invoice.netPayablePaise,
      netPayableFormatted: formatInr(invoice.netPayablePaise),
      cashTenderedFormatted: formatInr(invoice.cashTenderedPaise),
      changeDueFormatted: formatInr(invoice.changeDuePaise),
      creditDueFormatted: formatInr(invoice.paymentSplit.creditPaise),
      amountInWords: invoice.amountInWords,
    },
    upiUri,
  };
}
