import Dexie, { type Table } from 'dexie';
import type {
  BatchRecord,
  Customer,
  CustomerLedgerEntry,
  DailyStockSnapshot,
  ExpenseRecord,
  HeldBill,
  InvoiceRecord,
  InvoiceReturnRecord,
  ItemMaster,
  PharmacySettings,
  ScheduleHRegisterEntry,
  StockMovement,
  SyncConflictRecord,
  SyncOutboxItem,
} from '@medpulse/shared';

export interface MetaRecord {
  key: string;
  value: string;
}

export class MedPulseDB extends Dexie {
  items!: Table<ItemMaster, string>;
  batches!: Table<BatchRecord, string>;
  stockMovements!: Table<StockMovement, string>;
  customers!: Table<Customer, string>;
  customerLedger!: Table<CustomerLedgerEntry, string>;
  invoices!: Table<InvoiceRecord, string>;
  invoiceReturns!: Table<InvoiceReturnRecord, string>;
  heldBills!: Table<HeldBill, string>;
  scheduleHRegister!: Table<ScheduleHRegisterEntry, string>;
  expenses!: Table<ExpenseRecord, string>;
  dailyStockSnapshots!: Table<DailyStockSnapshot, string>;
  settings!: Table<PharmacySettings, string>;
  syncOutbox!: Table<SyncOutboxItem, string>;
  syncConflicts!: Table<SyncConflictRecord, string>;
  meta!: Table<MetaRecord, string>;

  constructor(name = 'medpulse_pos_db') {
    super(name);
    this.version(1).stores({
      items: 'id, pharmacyId, name, composition, manufacturer, schedule, rackLocation, isActive',
      batches: 'id, pharmacyId, itemId, batchNo, expiryDate, purchaseDate',
      stockMovements: 'id, pharmacyId, itemId, batchId, type, referenceId, createdAt',
      customers: 'id, pharmacyId, name, phone',
      customerLedger: 'id, pharmacyId, customerId, type, referenceInvoiceId, createdAt',
      invoices: 'id, pharmacyId, counterId, invoiceNo, status, customerId, createdAt',
      invoiceReturns: 'id, pharmacyId, originalInvoiceId, creditNoteNo, createdAt',
      heldBills: 'id, heldAt',
      scheduleHRegister: 'id, pharmacyId, invoiceId, dispensedAt, doctorName, patientName',
      expenses: 'id, pharmacyId, date, category, createdAt',
      dailyStockSnapshots: 'date',
      settings: 'id',
      syncOutbox: 'id, idempotencyKey, entityType, entityId, nextRetryAt, createdAt',
      syncConflicts: 'id, entityType, entityId, resolvedAt',
      meta: 'key',
    });
  }
}

export const db = new MedPulseDB();
