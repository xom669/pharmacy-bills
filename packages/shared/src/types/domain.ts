export type DrugSchedule = 'OTC' | 'H' | 'H1' | 'NARCOTIC';

export type DiscountMode = 'PER_ITEM' | 'FLAT_PERCENT' | 'FLAT_AMOUNT';

export type PaymentMode = 'CASH' | 'UPI' | 'CARD' | 'CREDIT' | 'SPLIT';

export type InvoiceStatus = 'DRAFT' | 'SAVED' | 'ON_HOLD' | 'VOID';

export type UserRole = 'OWNER' | 'PHARMACIST' | 'CASHIER';

export type PrintFormat = 'THERMAL_80' | 'A5_LANDSCAPE' | 'A4_PORTRAIT';

export type PharmacyNameFont =
  | 'MODERN_SANS'
  | 'CLASSIC_SERIF'
  | 'EXECUTIVE_SANS'
  | 'WIDE_CLEAN'
  | 'MONO_RECEIPT'
  | 'BOOK_SERIF'
  | 'COMPACT_DISPLAY';

export type StockMovementType =
  | 'OPENING'
  | 'PURCHASE'
  | 'SALE'
  | 'RETURN'
  | 'ADJUSTMENT';

export interface ItemMaster {
  id: string;
  pharmacyId: string;
  name: string;
  composition: string;
  manufacturer: string;
  category: string;
  hsnCode: string;
  gstRateBps: number; // e.g., 0, 500, 1200, 1800, 2800
  schedule: DrugSchedule;
  packSize: number; // units per strip/pack (e.g., 10 or 15)
  packUnitLabel: string; // e.g., 'Strip', 'Bottle', 'Vial'
  looseUnitLabel: string; // e.g., 'Tab', 'Cap', 'ml'
  barcodes: string[];
  rackLocation: string;
  reorderLevelUnits: number; // in base loose units
  defaultDiscountBps: number;
  isRefrigerated: boolean;
  isNonReturnable: boolean;
  isActive: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface BatchRecord {
  id: string;
  pharmacyId: string;
  itemId: string;
  batchNo: string;
  expiryDate: string; // ISO YYYY-MM-DD (last day of expiry month or exact date)
  expiryDisplay: string; // MM/YY
  ptrPaise: number; // Purchase rate per pack
  mrpPaise: number; // MRP per pack
  supplierName: string;
  purchaseBillNo: string;
  purchaseDate: string;
  updatedAt: string;
  updatedBy: string;
}

export interface StockMovement {
  id: string;
  pharmacyId: string;
  itemId: string;
  batchId: string;
  type: StockMovementType;
  qtyUnitsDelta: number; // base units (e.g. tablets); positive = in, negative = out
  unitCostPaise: number; // PTR per base unit at time of movement
  referenceType: 'INVOICE' | 'RETURN' | 'PURCHASE' | 'ADJUSTMENT' | 'OPENING';
  referenceId: string;
  reason?: string;
  counterId: string;
  createdAt: string;
  createdBy: string;
}

export interface Customer {
  id: string;
  pharmacyId: string;
  name: string;
  phone: string;
  age?: number;
  sex?: 'M' | 'F' | 'O';
  address?: string;
  dlNo?: string;
  gstin?: string;
  loyaltyPoints: number;
  updatedAt: string;
  updatedBy: string;
}

export interface CustomerLedgerEntry {
  id: string;
  pharmacyId: string;
  customerId: string;
  type: 'CREDIT_SALE' | 'PAYMENT' | 'RETURN_CREDIT' | 'ADJUSTMENT';
  amountPaise: number; // positive adds due, negative reduces due
  paymentMode?: PaymentMode;
  referenceInvoiceId?: string;
  referenceInvoiceNo?: string;
  note?: string;
  createdAt: string;
  createdBy: string;
}

export interface PaymentSplit {
  cashPaise: number;
  upiPaise: number;
  cardPaise: number;
  creditPaise: number;
}

export interface PharmacyProfileSnapshot {
  name: string;
  nameFontFamily?: PharmacyNameFont;
  address: string;
  phone: string;
  dlNo: string;
  gstin: string;
  stateCode: string;
  stateName: string;
  logoDataUrl?: string;
  upiId?: string;
  termsAndConditions: string;
}

export interface InvoiceLineRecord {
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
  expiryDisplay: string;
  qtyUnits: number; // display qty (strips or loose units)
  packSize: number;
  isLoose: boolean;
  unitLabel: string;
  baseUnitsDeducted: number; // qtyUnits * packSize (or qtyUnits if loose)
  unitMrpPaise: number; // MRP per pack (or per unit for custom charge)
  effectiveUnitMrpPaise: number;
  ptrPerBaseUnitPaise: number;
  discountPctBps: number;
  effectiveDiscountPctBps: number;
  lineGrossPaise: number;
  lineDiscountPaise: number;
  lineNetPaise: number;
  gstRateBps: number;
  taxablePaise: number;
  taxableUnitRatePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  isCustomCharge: boolean;
}

export interface GstSlabSummary {
  gstRateBps: number;
  gstRatePercent: number;
  grossPaise: number;
  discountPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalTaxPaise: number;
  netPaise: number;
}

export interface InvoiceRecord {
  id: string;
  pharmacyId: string;
  counterId: string;
  invoiceNo: string;
  status: InvoiceStatus;
  createdAt: string;
  createdBy: string;
  pharmacySnapshot: PharmacyProfileSnapshot;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerAge?: number;
  customerSex?: 'M' | 'F' | 'O';
  customerAddress?: string;
  customerDlNo?: string;
  customerGstin?: string;
  doctorName?: string;
  discountMode: DiscountMode;
  flatDiscountValue: number; // percent (bps if FLAT_PERCENT) or paise (if FLAT_AMOUNT)
  isIgst: boolean;
  paymentMode: PaymentMode;
  paymentSplit: PaymentSplit;
  cashTenderedPaise: number;
  changeDuePaise: number;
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
  hasScheduleH: boolean;
}

export interface InvoiceReturnRecord {
  id: string;
  pharmacyId: string;
  creditNoteNo: string;
  originalInvoiceId: string;
  originalInvoiceNo: string;
  customerId?: string;
  customerName: string;
  reason: string;
  refundMode: 'CASH' | 'UPI' | 'LEDGER_ADJUST';
  lines: Array<{
    lineId: string;
    itemId: string;
    batchId: string;
    itemName: string;
    batchNo: string;
    qtyBaseUnitsReturned: number;
    refundPaise: number;
    taxablePaise: number;
    taxPaise: number;
  }>;
  totalRefundPaise: number;
  createdAt: string;
  createdBy: string;
}

export interface HeldBill {
  id: string;
  heldAt: string;
  label: string;
  payloadJson: string;
}

export interface ScheduleHRegisterEntry {
  id: string;
  pharmacyId: string;
  invoiceId: string;
  invoiceNo: string;
  dispensedAt: string;
  patientName: string;
  patientPhone: string;
  patientAge?: number;
  doctorName: string;
  itemName: string;
  composition: string;
  schedule: DrugSchedule;
  batchNo: string;
  qtyDisplay: string;
  pharmacistName: string;
}

export type ExpenseCategory =
  | 'RENT'
  | 'SALARY'
  | 'ELECTRICITY'
  | 'TRANSPORT'
  | 'MISC'
  | 'CUSTOM';

export interface ExpenseRecord {
  id: string;
  pharmacyId: string;
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  customCategory?: string;
  amountPaise: number;
  paymentMode: 'CASH' | 'UPI' | 'CARD' | 'BANK';
  note: string;
  attachmentName?: string;
  createdAt: string;
  createdBy: string;
  updatedAt: string;
}

export interface DailyStockSnapshot {
  date: string; // YYYY-MM-DD
  openingQtyBaseUnits: number;
  openingValuePtrPaise: number;
  openingValueMrpPaise: number;
  closingQtyBaseUnits: number;
  closingValuePtrPaise: number;
  closingValueMrpPaise: number;
  computedAt: string;
}

export interface PrintFormatOptions {
  copies: number;
  copyLabel: 'ORIGINAL FOR RECIPIENT' | 'DUPLICATE FOR TRANSPORTER' | 'CUSTOMER COPY' | 'NONE';
  showLogo: boolean;
  showBatch: boolean;
  showExpiry: boolean;
  showComposition: boolean;
  showHsn: boolean;
  showGstSummary: boolean;
  showAmountInWords: boolean;
  showUpiQr: boolean;
  showTerms: boolean;
  fontSize: 'S' | 'M' | 'L';
  showMarginGuides: boolean;
}

export interface PharmacySettings {
  id: string; // 'default'
  pharmacyId: string;
  counterId: string;
  profile: PharmacyProfileSnapshot;
  invoicePrefix: string;
  invoiceResetRule: 'DAILY' | 'NEVER';
  nearExpiryDays: number; // default 90
  allowNegativeStock: boolean;
  enableLoyalty: boolean;
  defaultIgst: boolean;
  gstSlabsBps: number[]; // [0, 500, 1200, 1800, 2800]
  roleDiscountCapsBps: Record<UserRole, number>;
  printers: {
    defaultFormat: PrintFormat;
    autoPrintAfterSave: boolean;
    thermalWidthMm: 80 | 58;
    defaultPrinterNames: Record<PrintFormat, string>;
    lastUsedFormat: PrintFormat;
    formatOptions: Record<PrintFormat, PrintFormatOptions>;
  };
  activeUser: {
    id: string;
    name: string;
    role: UserRole;
  };
  users: Array<{
    id: string;
    userCode?: string;
    email?: string;
    name: string;
    role: UserRole;
    pin: string;
    isActive: boolean;
  }>;
  updatedAt: string;
}

export interface SyncOutboxItem {
  id: string;
  idempotencyKey: string;
  entityType: 'INVOICE' | 'STOCK_MOVEMENT' | 'CUSTOMER' | 'CUSTOMER_LEDGER' | 'EXPENSE' | 'ITEM' | 'BATCH' | 'RETURN' | 'SETTINGS';
  entityId: string;
  payload: unknown;
  createdAt: string;
  attempts: number;
  lastError?: string;
  nextRetryAt: string;
}

export interface SyncConflictRecord {
  id: string;
  entityType: string;
  entityId: string;
  reason: string;
  localTimestamp: string;
  serverTimestamp: string;
  resolvedAt: string;
}
