import {
  formatInvoiceNumber,
  type BatchRecord,
  type Customer,
  type CustomerLedgerEntry,
  type DailyStockSnapshot,
  type ExpenseRecord,
  type InvoiceRecord,
  type InvoiceReturnRecord,
  type ItemMaster,
  type PaymentMode,
  type PharmacySettings,
  type ScheduleHRegisterEntry,
  type StockMovement,
  type SyncOutboxItem,
} from '@medpulse/shared';
import { db } from '../dexie';
import { createDefaultSettings } from '../defaults';
import { computeBatchStockMap } from './inventoryHelpers';

function makeOutboxItem(
  entityType: SyncOutboxItem['entityType'],
  entityId: string,
  payload: unknown
): SyncOutboxItem {
  const nowIso = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    idempotencyKey: `${entityType}:${entityId}:${crypto.randomUUID()}`,
    entityType,
    entityId,
    payload,
    createdAt: nowIso,
    attempts: 0,
    nextRetryAt: nowIso,
  };
}

export async function getSettings(): Promise<PharmacySettings> {
  const s = await db.settings.get('default');
  if (s) return s;
  const def = createDefaultSettings();
  await db.settings.put(def);
  return def;
}

export async function updateSettings(next: PharmacySettings): Promise<void> {
  const updated: PharmacySettings = {
    ...next,
    updatedAt: new Date().toISOString(),
  };
  await db.transaction('rw', [db.settings, db.syncOutbox], async () => {
    await db.settings.put(updated);
    await db.syncOutbox.put(makeOutboxItem('SETTINGS', updated.id, updated));
  });
}

export async function previewNextInvoiceNumber(now = new Date()): Promise<string> {
  const settings = await getSettings();
  const todayKey = now.toISOString().slice(0, 10);
  const metaSeq = await db.meta.get('invoiceSeq');
  const metaDate = await db.meta.get('invoiceSeqDate');

  let nextSeq = metaSeq ? parseInt(metaSeq.value, 10) + 1 : 1;
  if (settings.invoiceResetRule === 'DAILY' && metaDate?.value !== todayKey) {
    nextSeq = 1;
  }
  return formatInvoiceNumber(now, nextSeq, settings.invoicePrefix);
}

export async function allocateInvoiceNumber(now = new Date()): Promise<string> {
  const settings = await getSettings();
  const todayKey = now.toISOString().slice(0, 10);
  const metaSeq = await db.meta.get('invoiceSeq');
  const metaDate = await db.meta.get('invoiceSeqDate');

  let nextSeq = metaSeq ? parseInt(metaSeq.value, 10) + 1 : 1;
  if (settings.invoiceResetRule === 'DAILY' && metaDate?.value !== todayKey) {
    nextSeq = 1;
  }

  await db.meta.bulkPut([
    { key: 'invoiceSeq', value: String(nextSeq) },
    { key: 'invoiceSeqDate', value: todayKey },
  ]);

  return formatInvoiceNumber(now, nextSeq, settings.invoicePrefix);
}

export interface SaveInvoiceParams {
  invoice: Omit<InvoiceRecord, 'invoiceNo' | 'status'>;
}

export async function saveInvoiceTransaction(
  params: SaveInvoiceParams
): Promise<InvoiceRecord> {
  const settings = await getSettings();
  const now = new Date();

  return db.transaction(
    'rw',
    [
      db.invoices,
      db.stockMovements,
      db.customers,
      db.customerLedger,
      db.scheduleHRegister,
      db.syncOutbox,
      db.meta,
      db.settings,
    ],
    async () => {
      // Validate batch stock unless negative stock override is enabled
      const allMovements = await db.stockMovements.toArray();
      const stockMap = computeBatchStockMap(allMovements);

      for (const line of params.invoice.lines) {
        if (line.isCustomCharge || !line.batchId) continue;
        const avail = stockMap.get(line.batchId) ?? 0;
        if (!settings.allowNegativeStock && line.baseUnitsDeducted > avail) {
          throw new Error(
            `Insufficient stock for ${line.itemName} (Batch ${line.batchNo}): requested ${line.baseUnitsDeducted} units, available ${avail}`
          );
        }
      }

      if (params.invoice.hasScheduleH) {
        if (!params.invoice.customerName.trim() || !params.invoice.doctorName?.trim()) {
          throw new Error(
            'Schedule-H / H1 / Narcotic items require Patient Name and Prescribing Doctor.'
          );
        }
      }

      const invoiceNo = await allocateInvoiceNumber(now);
      const savedInvoice: InvoiceRecord = {
        ...params.invoice,
        invoiceNo,
        status: 'SAVED',
        createdAt: now.toISOString(),
      };

      await db.invoices.put(savedInvoice);
      await db.syncOutbox.put(makeOutboxItem('INVOICE', savedInvoice.id, savedInvoice));

      // Append stock movements
      const movements: StockMovement[] = [];
      for (const line of savedInvoice.lines) {
        if (line.isCustomCharge || !line.batchId || !line.itemId) continue;
        const mov: StockMovement = {
          id: crypto.randomUUID(),
          pharmacyId: savedInvoice.pharmacyId,
          itemId: line.itemId,
          batchId: line.batchId,
          type: 'SALE',
          qtyUnitsDelta: -line.baseUnitsDeducted,
          unitCostPaise: line.ptrPerBaseUnitPaise,
          referenceType: 'INVOICE',
          referenceId: savedInvoice.id,
          counterId: savedInvoice.counterId,
          createdAt: savedInvoice.createdAt,
          createdBy: savedInvoice.createdBy,
        };
        movements.push(mov);
      }
      if (movements.length > 0) {
        await db.stockMovements.bulkPut(movements);
        for (const m of movements) {
          await db.syncOutbox.put(makeOutboxItem('STOCK_MOVEMENT', m.id, m));
        }
      }

      // Ensure customer exists or create if phone/name provided and not walk-in
      let customerId = savedInvoice.customerId;
      if (
        !customerId &&
        savedInvoice.customerName.trim() &&
        savedInvoice.customerName.trim().toLowerCase() !== 'walk-in customer'
      ) {
        const newCust: Customer = {
          id: crypto.randomUUID(),
          pharmacyId: savedInvoice.pharmacyId,
          name: savedInvoice.customerName.trim(),
          phone: savedInvoice.customerPhone.trim(),
          age: savedInvoice.customerAge,
          sex: savedInvoice.customerSex,
          address: savedInvoice.customerAddress,
          dlNo: savedInvoice.customerDlNo,
          gstin: savedInvoice.customerGstin,
          loyaltyPoints: 0,
          updatedAt: savedInvoice.createdAt,
          updatedBy: savedInvoice.createdBy,
        };
        await db.customers.put(newCust);
        await db.syncOutbox.put(makeOutboxItem('CUSTOMER', newCust.id, newCust));
        customerId = newCust.id;
        savedInvoice.customerId = customerId;
        await db.invoices.put(savedInvoice);
      }

      // Credit / Due ledger entry
      if (savedInvoice.paymentSplit.creditPaise > 0) {
        if (!customerId) {
          throw new Error('Customer name is required for Credit / Due billing.');
        }
        const entry: CustomerLedgerEntry = {
          id: crypto.randomUUID(),
          pharmacyId: savedInvoice.pharmacyId,
          customerId,
          type: 'CREDIT_SALE',
          amountPaise: savedInvoice.paymentSplit.creditPaise,
          paymentMode: savedInvoice.paymentMode,
          referenceInvoiceId: savedInvoice.id,
          referenceInvoiceNo: savedInvoice.invoiceNo,
          note: `Credit bill ${savedInvoice.invoiceNo}`,
          createdAt: savedInvoice.createdAt,
          createdBy: savedInvoice.createdBy,
        };
        await db.customerLedger.put(entry);
        await db.syncOutbox.put(makeOutboxItem('CUSTOMER_LEDGER', entry.id, entry));
      }

      // Schedule-H register entries
      const schedEntries: ScheduleHRegisterEntry[] = [];
      for (const line of savedInvoice.lines) {
        if (line.schedule === 'H' || line.schedule === 'H1' || line.schedule === 'NARCOTIC') {
          schedEntries.push({
            id: crypto.randomUUID(),
            pharmacyId: savedInvoice.pharmacyId,
            invoiceId: savedInvoice.id,
            invoiceNo: savedInvoice.invoiceNo,
            dispensedAt: savedInvoice.createdAt,
            patientName: savedInvoice.customerName,
            patientPhone: savedInvoice.customerPhone,
            patientAge: savedInvoice.customerAge,
            doctorName: savedInvoice.doctorName ?? '',
            itemName: line.itemName,
            composition: line.composition,
            schedule: line.schedule,
            batchNo: line.batchNo,
            qtyDisplay: `${line.qtyUnits} ${line.unitLabel} (${line.baseUnitsDeducted} base)`,
            pharmacistName: savedInvoice.createdBy,
          });
        }
      }
      if (schedEntries.length > 0) {
        await db.scheduleHRegister.bulkPut(schedEntries);
      }

      return savedInvoice;
    }
  );
}

export async function savePurchaseEntry(params: {
  supplierName: string;
  purchaseBillNo: string;
  purchaseDate: string;
  lines: Array<{
    itemId: string;
    batchNo: string;
    expiryDate: string; // YYYY-MM-DD
    qtyPacks: number;
    qtyLoose?: number;
    ptrPaise: number;
    mrpPaise: number;
  }>;
}): Promise<void> {
  const settings = await getSettings();
  const nowIso = new Date().toISOString();

  await db.transaction(
    'rw',
    [db.items, db.batches, db.stockMovements, db.syncOutbox],
    async () => {
      for (const [idx, line] of params.lines.entries()) {
        const item = await db.items.get(line.itemId);
        if (!item) continue;

        const baseQty =
          Math.max(0, Math.round(line.qtyPacks) * Math.max(1, item.packSize)) +
          Math.max(0, Math.round(line.qtyLoose ?? 0));
        if (baseQty <= 0) continue;

        const d = new Date(line.expiryDate + 'T00:00:00');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const yy = String(d.getFullYear()).slice(-2);

        const cleanBatchNo =
          line.batchNo.trim().toUpperCase() ||
          `${item.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() || 'BAT'}-${String(
            idx + 1
          ).padStart(2, '0')}`;

        const existingBatch = await db.batches
          .where('itemId')
          .equals(item.id)
          .filter((b) => b.batchNo.toUpperCase() === cleanBatchNo)
          .first();

        const batchId = existingBatch?.id ?? crypto.randomUUID();
        const batchRecord: BatchRecord = {
          id: batchId,
          pharmacyId: settings.pharmacyId,
          itemId: item.id,
          batchNo: cleanBatchNo,
          expiryDate: line.expiryDate,
          expiryDisplay: `${mm}/${yy}`,
          ptrPaise: Math.max(0, Math.round(line.ptrPaise)),
          mrpPaise: Math.max(0, Math.round(line.mrpPaise)),
          supplierName: params.supplierName.trim() || 'Direct Stock-In',
          purchaseBillNo: params.purchaseBillNo.trim() || `BILL-${nowIso.slice(2, 10).replace(/-/g, '')}`,
          purchaseDate: params.purchaseDate,
          updatedAt: nowIso,
          updatedBy: settings.activeUser.name,
        };
        await db.batches.put(batchRecord);
        await db.syncOutbox.put(makeOutboxItem('BATCH', batchRecord.id, batchRecord));

        const mov: StockMovement = {
          id: crypto.randomUUID(),
          pharmacyId: settings.pharmacyId,
          itemId: item.id,
          batchId,
          type: 'PURCHASE',
          qtyUnitsDelta: baseQty,
          unitCostPaise: Math.round(batchRecord.ptrPaise / Math.max(1, item.packSize)),
          referenceType: 'PURCHASE',
          referenceId: params.purchaseBillNo.trim() || batchId,
          reason: `Purchase from ${batchRecord.supplierName}`,
          counterId: settings.counterId,
          createdAt: nowIso,
          createdBy: settings.activeUser.name,
        };
        await db.stockMovements.put(mov);
        await db.syncOutbox.put(makeOutboxItem('STOCK_MOVEMENT', mov.id, mov));
      }
    }
  );
}

export async function recordStockAdjustment(params: {
  itemId: string;
  batchId: string;
  qtyUnitsDelta: number;
  reason: string;
}): Promise<void> {
  const settings = await getSettings();
  const batch = await db.batches.get(params.batchId);
  const item = await db.items.get(params.itemId);
  if (!batch || !item) throw new Error('Batch or item not found');

  const mov: StockMovement = {
    id: crypto.randomUUID(),
    pharmacyId: settings.pharmacyId,
    itemId: item.id,
    batchId: batch.id,
    type: 'ADJUSTMENT',
    qtyUnitsDelta: Math.round(params.qtyUnitsDelta),
    unitCostPaise: Math.round(batch.ptrPaise / Math.max(1, item.packSize)),
    referenceType: 'ADJUSTMENT',
    referenceId: crypto.randomUUID(),
    reason: params.reason.trim(),
    counterId: settings.counterId,
    createdAt: new Date().toISOString(),
    createdBy: settings.activeUser.name,
  };

  await db.transaction('rw', [db.stockMovements, db.syncOutbox], async () => {
    await db.stockMovements.put(mov);
    await db.syncOutbox.put(makeOutboxItem('STOCK_MOVEMENT', mov.id, mov));
  });
}

export async function quickAddOrTallyStock(params: {
  itemId: string;
  mode: 'ADD' | 'TALLY';
  batchId?: string;
  newBatch?: {
    batchNo: string;
    expiryDate: string;
    ptrPaise: number;
    mrpPaise: number;
    supplierName?: string;
    purchaseBillNo?: string;
  };
  packs: number;
  looseUnits: number;
  reason?: string;
}): Promise<{
  batchId: string;
  batchNo: string;
  previousBatchUnits: number;
  newBatchUnits: number;
  deltaUnits: number;
}> {
  const settings = await getSettings();
  const item = await db.items.get(params.itemId);
  if (!item) throw new Error('Medicine item not found');

  const packSize = Math.max(1, Math.round(item.packSize));
  const safePacks = Math.max(0, Math.round(params.packs));
  const safeLoose = Math.max(0, Math.round(params.looseUnits));
  const enteredUnits = safePacks * packSize + safeLoose;
  const nowIso = new Date().toISOString();

  return db.transaction(
    'rw',
    [db.batches, db.stockMovements, db.syncOutbox],
    async () => {
      let targetBatch: BatchRecord | undefined;

      if (params.batchId && params.batchId !== '__NEW__') {
        targetBatch = await db.batches.get(params.batchId);
      }

      if (!targetBatch) {
        const nb = params.newBatch;
        const expiryDate =
          nb?.expiryDate ||
          new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
        const d = new Date(expiryDate + 'T00:00:00');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const yy = String(d.getFullYear()).slice(-2);

        const existingBatches = await db.batches.where('itemId').equals(item.id).toArray();
        const fallbackBatchNo =
          nb?.batchNo.trim().toUpperCase() ||
          `${item.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() || 'BAT'}${String(
            existingBatches.length + 1
          ).padStart(2, '0')}`;

        targetBatch = {
          id: crypto.randomUUID(),
          pharmacyId: settings.pharmacyId,
          itemId: item.id,
          batchNo: fallbackBatchNo,
          expiryDate,
          expiryDisplay: `${mm}/${yy}`,
          ptrPaise: Math.max(0, Math.round(nb?.ptrPaise ?? 0)),
          mrpPaise: Math.max(0, Math.round(nb?.mrpPaise ?? 0)),
          supplierName: nb?.supplierName?.trim() || 'Direct Counter Stock-In',
          purchaseBillNo:
            nb?.purchaseBillNo?.trim() || `STK-${nowIso.slice(2, 10).replace(/-/g, '')}`,
          purchaseDate: nowIso.slice(0, 10),
          updatedAt: nowIso,
          updatedBy: settings.activeUser.name,
        };
        await db.batches.put(targetBatch);
        await db.syncOutbox.put(makeOutboxItem('BATCH', targetBatch.id, targetBatch));
      }

      const batchMovs = await db.stockMovements
        .where('batchId')
        .equals(targetBatch.id)
        .toArray();
      const previousBatchUnits = batchMovs.reduce((s, m) => s + m.qtyUnitsDelta, 0);

      const deltaUnits =
        params.mode === 'ADD' ? enteredUnits : enteredUnits - previousBatchUnits;
      const newBatchUnits =
        params.mode === 'ADD' ? previousBatchUnits + enteredUnits : enteredUnits;

      if (deltaUnits !== 0) {
        const defaultReason =
          params.mode === 'ADD'
            ? `Added ${safePacks} ${item.packUnitLabel} + ${safeLoose} ${item.looseUnitLabel} (+${enteredUnits} ${item.looseUnitLabel}s)`
            : `Manual shelf tally (${previousBatchUnits} → ${enteredUnits} ${item.looseUnitLabel}s)`;

        const mov: StockMovement = {
          id: crypto.randomUUID(),
          pharmacyId: settings.pharmacyId,
          itemId: item.id,
          batchId: targetBatch.id,
          type: params.mode === 'ADD' ? 'PURCHASE' : 'ADJUSTMENT',
          qtyUnitsDelta: deltaUnits,
          unitCostPaise: Math.round(targetBatch.ptrPaise / packSize),
          referenceType: params.mode === 'ADD' ? 'PURCHASE' : 'ADJUSTMENT',
          referenceId: crypto.randomUUID(),
          reason: params.reason?.trim() || defaultReason,
          counterId: settings.counterId,
          createdAt: nowIso,
          createdBy: settings.activeUser.name,
        };
        await db.stockMovements.put(mov);
        await db.syncOutbox.put(makeOutboxItem('STOCK_MOVEMENT', mov.id, mov));
      }

      return {
        batchId: targetBatch.id,
        batchNo: targetBatch.batchNo,
        previousBatchUnits,
        newBatchUnits,
        deltaUnits,
      };
    }
  );
}

export async function collectCustomerPayment(params: {
  customerId: string;
  amountPaise: number;
  paymentMode: PaymentMode;
  note: string;
}): Promise<CustomerLedgerEntry> {
  const settings = await getSettings();
  const entry: CustomerLedgerEntry = {
    id: crypto.randomUUID(),
    pharmacyId: settings.pharmacyId,
    customerId: params.customerId,
    type: 'PAYMENT',
    amountPaise: -Math.abs(Math.round(params.amountPaise)),
    paymentMode: params.paymentMode,
    note: params.note.trim() || 'Due payment collected',
    createdAt: new Date().toISOString(),
    createdBy: settings.activeUser.name,
  };

  await db.transaction('rw', [db.customerLedger, db.syncOutbox], async () => {
    await db.customerLedger.put(entry);
    await db.syncOutbox.put(makeOutboxItem('CUSTOMER_LEDGER', entry.id, entry));
  });
  return entry;
}

export async function createSalesReturn(params: {
  originalInvoice: InvoiceRecord;
  reason: string;
  refundMode: 'CASH' | 'UPI' | 'LEDGER_ADJUST';
  itemsToReturn: Array<{
    lineId: string;
    qtyBaseUnitsReturned: number;
  }>;
}): Promise<InvoiceReturnRecord> {
  const settings = await getSettings();
  const nowIso = new Date().toISOString();
  const itemsById = new Map((await db.items.toArray()).map((i) => [i.id, i]));

  const returnLines: InvoiceReturnRecord['lines'] = [];
  let totalRefundPaise = 0;

  for (const req of params.itemsToReturn) {
    if (req.qtyBaseUnitsReturned <= 0) continue;
    const origLine = params.originalInvoice.lines.find((l) => l.lineId === req.lineId);
    if (!origLine || origLine.isCustomCharge || !origLine.itemId || !origLine.batchId) continue;

    const item = itemsById.get(origLine.itemId);
    if (item?.isNonReturnable) {
      throw new Error(`${origLine.itemName} is marked non-returnable.`);
    }
    const maxBase = origLine.baseUnitsDeducted;
    const qty = Math.min(maxBase, Math.round(req.qtyBaseUnitsReturned));
    const ratio = maxBase > 0 ? qty / maxBase : 0;
    const refundPaise = Math.round(origLine.lineNetPaise * ratio);
    const taxablePaise = Math.round(origLine.taxablePaise * ratio);
    const taxPaise = refundPaise - taxablePaise;

    returnLines.push({
      lineId: origLine.lineId,
      itemId: origLine.itemId,
      batchId: origLine.batchId,
      itemName: origLine.itemName,
      batchNo: origLine.batchNo,
      qtyBaseUnitsReturned: qty,
      refundPaise,
      taxablePaise,
      taxPaise,
    });
    totalRefundPaise += refundPaise;
  }

  if (returnLines.length === 0) {
    throw new Error('Select at least one returnable item quantity.');
  }

  const returnRec: InvoiceReturnRecord = {
    id: crypto.randomUUID(),
    pharmacyId: settings.pharmacyId,
    creditNoteNo: `CN-${Date.now().toString().slice(-6)}`,
    originalInvoiceId: params.originalInvoice.id,
    originalInvoiceNo: params.originalInvoice.invoiceNo,
    customerId: params.originalInvoice.customerId,
    customerName: params.originalInvoice.customerName,
    reason: params.reason.trim() || 'Customer return',
    refundMode: params.refundMode,
    lines: returnLines,
    totalRefundPaise,
    createdAt: nowIso,
    createdBy: settings.activeUser.name,
  };

  await db.transaction(
    'rw',
    [db.invoiceReturns, db.stockMovements, db.customerLedger, db.syncOutbox],
    async () => {
      await db.invoiceReturns.put(returnRec);
      await db.syncOutbox.put(makeOutboxItem('RETURN', returnRec.id, returnRec));

      for (const rl of returnLines) {
        const origLine = params.originalInvoice.lines.find((l) => l.lineId === rl.lineId);
        const mov: StockMovement = {
          id: crypto.randomUUID(),
          pharmacyId: settings.pharmacyId,
          itemId: rl.itemId,
          batchId: rl.batchId,
          type: 'RETURN',
          qtyUnitsDelta: rl.qtyBaseUnitsReturned,
          unitCostPaise: origLine?.ptrPerBaseUnitPaise ?? 0,
          referenceType: 'RETURN',
          referenceId: returnRec.id,
          reason: returnRec.reason,
          counterId: settings.counterId,
          createdAt: nowIso,
          createdBy: settings.activeUser.name,
        };
        await db.stockMovements.put(mov);
        await db.syncOutbox.put(makeOutboxItem('STOCK_MOVEMENT', mov.id, mov));
      }

      if (params.refundMode === 'LEDGER_ADJUST' && params.originalInvoice.customerId) {
        const led: CustomerLedgerEntry = {
          id: crypto.randomUUID(),
          pharmacyId: settings.pharmacyId,
          customerId: params.originalInvoice.customerId,
          type: 'RETURN_CREDIT',
          amountPaise: -totalRefundPaise,
          referenceInvoiceId: params.originalInvoice.id,
          referenceInvoiceNo: returnRec.creditNoteNo,
          note: `Credit note against ${params.originalInvoice.invoiceNo}`,
          createdAt: nowIso,
          createdBy: settings.activeUser.name,
        };
        await db.customerLedger.put(led);
        await db.syncOutbox.put(makeOutboxItem('CUSTOMER_LEDGER', led.id, led));
      }
    }
  );

  return returnRec;
}

export async function saveExpenseRecord(expense: ExpenseRecord): Promise<void> {
  await db.transaction('rw', [db.expenses, db.syncOutbox], async () => {
    await db.expenses.put(expense);
    await db.syncOutbox.put(makeOutboxItem('EXPENSE', expense.id, expense));
  });
}

export async function saveItemAndOptionalBatch(
  item: ItemMaster,
  openingBatch?: {
    batchNo: string;
    expiryDate: string;
    qtyPacks: number;
    qtyLoose?: number;
    ptrPaise: number;
    mrpPaise: number;
    supplierName?: string;
  }
): Promise<void> {
  const settings = await getSettings();
  const nowIso = new Date().toISOString();
  await db.transaction(
    'rw',
    [db.items, db.batches, db.stockMovements, db.syncOutbox],
    async () => {
      await db.items.put(item);
      await db.syncOutbox.put(makeOutboxItem('ITEM', item.id, item));

      if (openingBatch) {
        const packSize = Math.max(1, Math.round(item.packSize));
        const totalUnits =
          Math.max(0, Math.round(openingBatch.qtyPacks) * packSize) +
          Math.max(0, Math.round(openingBatch.qtyLoose ?? 0));
        const hasBatchMeta =
          Boolean(openingBatch.batchNo.trim()) ||
          openingBatch.mrpPaise > 0 ||
          openingBatch.ptrPaise > 0;

        if (totalUnits > 0 || hasBatchMeta) {
          const expiryDate =
            openingBatch.expiryDate ||
            new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
          const d = new Date(expiryDate + 'T00:00:00');
          const mm = String(d.getMonth() + 1).padStart(2, '0');
          const yy = String(d.getFullYear()).slice(-2);

          const batchNo =
            openingBatch.batchNo.trim().toUpperCase() ||
            `${item.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() || 'BAT'}01`;

          const batchRecord: BatchRecord = {
            id: crypto.randomUUID(),
            pharmacyId: settings.pharmacyId,
            itemId: item.id,
            batchNo,
            expiryDate,
            expiryDisplay: `${mm}/${yy}`,
            ptrPaise: Math.max(0, Math.round(openingBatch.ptrPaise)),
            mrpPaise: Math.max(0, Math.round(openingBatch.mrpPaise)),
            supplierName: openingBatch.supplierName?.trim() || 'Opening Stock',
            purchaseBillNo: 'OPENING',
            purchaseDate: nowIso.slice(0, 10),
            updatedAt: nowIso,
            updatedBy: settings.activeUser.name,
          };
          await db.batches.put(batchRecord);
          await db.syncOutbox.put(makeOutboxItem('BATCH', batchRecord.id, batchRecord));

          if (totalUnits > 0) {
            const mov: StockMovement = {
              id: crypto.randomUUID(),
              pharmacyId: settings.pharmacyId,
              itemId: item.id,
              batchId: batchRecord.id,
              type: 'OPENING',
              qtyUnitsDelta: totalUnits,
              unitCostPaise: Math.round(batchRecord.ptrPaise / packSize),
              referenceType: 'OPENING',
              referenceId: batchRecord.id,
              reason: `Initial stock on item creation (+${totalUnits} ${item.looseUnitLabel}s)`,
              counterId: settings.counterId,
              createdAt: nowIso,
              createdBy: settings.activeUser.name,
            };
            await db.stockMovements.put(mov);
            await db.syncOutbox.put(makeOutboxItem('STOCK_MOVEMENT', mov.id, mov));
          }
        }
      }
    }
  );
}

export async function updateItemAndBatch(params: {
  item: ItemMaster;
  batchEdit?: {
    batchId: string;
    batchNo: string;
    expiryDate: string;
    mrpPaise: number;
    ptrPaise: number;
    targetQtyBaseUnits: number;
  };
}): Promise<void> {
  const settings = await getSettings();
  const nowIso = new Date().toISOString();

  await db.transaction(
    'rw',
    [db.items, db.batches, db.stockMovements, db.syncOutbox],
    async () => {
      const updatedItem: ItemMaster = {
        ...params.item,
        updatedAt: nowIso,
        updatedBy: settings.activeUser.name,
      };
      await db.items.put(updatedItem);
      await db.syncOutbox.put(makeOutboxItem('ITEM', updatedItem.id, updatedItem));

      if (params.batchEdit) {
        const existing = params.batchEdit.batchId
          ? await db.batches.get(params.batchEdit.batchId)
          : undefined;

        const expiryDate =
          params.batchEdit.expiryDate ||
          new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10);
        const d = new Date(expiryDate + 'T00:00:00');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const yy = String(d.getFullYear()).slice(-2);

        if (existing) {
          const updatedBatch: BatchRecord = {
            ...existing,
            batchNo: params.batchEdit.batchNo.trim().toUpperCase() || existing.batchNo,
            expiryDate,
            expiryDisplay: `${mm}/${yy}`,
            mrpPaise: Math.max(0, Math.round(params.batchEdit.mrpPaise)),
            ptrPaise: Math.max(0, Math.round(params.batchEdit.ptrPaise)),
            updatedAt: nowIso,
            updatedBy: settings.activeUser.name,
          };
          await db.batches.put(updatedBatch);
          await db.syncOutbox.put(makeOutboxItem('BATCH', updatedBatch.id, updatedBatch));

          const batchMovs = await db.stockMovements
            .where('batchId')
            .equals(existing.id)
            .toArray();
          const currentQty = batchMovs.reduce((s, m) => s + m.qtyUnitsDelta, 0);
          const delta = Math.round(params.batchEdit.targetQtyBaseUnits) - currentQty;

          if (delta !== 0) {
            const mov: StockMovement = {
              id: crypto.randomUUID(),
              pharmacyId: settings.pharmacyId,
              itemId: updatedItem.id,
              batchId: existing.id,
              type: 'ADJUSTMENT',
              qtyUnitsDelta: delta,
              unitCostPaise: Math.round(
                updatedBatch.ptrPaise / Math.max(1, updatedItem.packSize)
              ),
              referenceType: 'ADJUSTMENT',
              referenceId: crypto.randomUUID(),
              reason: 'Manual item/batch edit',
              counterId: settings.counterId,
              createdAt: nowIso,
              createdBy: settings.activeUser.name,
            };
            await db.stockMovements.put(mov);
            await db.syncOutbox.put(makeOutboxItem('STOCK_MOVEMENT', mov.id, mov));
          }
        } else {
          const targetQty = Math.max(0, Math.round(params.batchEdit.targetQtyBaseUnits));
          const hasBatchData =
            targetQty > 0 ||
            Boolean(params.batchEdit.batchNo.trim()) ||
            params.batchEdit.mrpPaise > 0 ||
            params.batchEdit.ptrPaise > 0;
          if (hasBatchData) {
            const newBatchNo =
              params.batchEdit.batchNo.trim().toUpperCase() ||
              `${updatedItem.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() || 'BAT'}01`;
            const createdBatch: BatchRecord = {
              id: crypto.randomUUID(),
              pharmacyId: settings.pharmacyId,
              itemId: updatedItem.id,
              batchNo: newBatchNo,
              expiryDate,
              expiryDisplay: `${mm}/${yy}`,
              mrpPaise: Math.max(0, Math.round(params.batchEdit.mrpPaise)),
              ptrPaise: Math.max(0, Math.round(params.batchEdit.ptrPaise)),
              supplierName: 'Opening / Manual Entry',
              purchaseBillNo: 'MANUAL',
              purchaseDate: nowIso.slice(0, 10),
              updatedAt: nowIso,
              updatedBy: settings.activeUser.name,
            };
            await db.batches.put(createdBatch);
            await db.syncOutbox.put(makeOutboxItem('BATCH', createdBatch.id, createdBatch));

            if (targetQty > 0) {
              const mov: StockMovement = {
                id: crypto.randomUUID(),
                pharmacyId: settings.pharmacyId,
                itemId: updatedItem.id,
                batchId: createdBatch.id,
                type: 'ADJUSTMENT',
                qtyUnitsDelta: targetQty,
                unitCostPaise: Math.round(
                  createdBatch.ptrPaise / Math.max(1, updatedItem.packSize)
                ),
                referenceType: 'ADJUSTMENT',
                referenceId: crypto.randomUUID(),
                reason: 'Initial batch stock via Edit Item',
                counterId: settings.counterId,
                createdAt: nowIso,
                createdBy: settings.activeUser.name,
              };
              await db.stockMovements.put(mov);
              await db.syncOutbox.put(makeOutboxItem('STOCK_MOVEMENT', mov.id, mov));
            }
          }
        }
      }
    }
  );
}

export async function markItemOutOfStock(itemId: string): Promise<void> {
  const settings = await getSettings();
  const nowIso = new Date().toISOString();
  const [item, batches, movements] = await Promise.all([
    db.items.get(itemId),
    db.batches.where('itemId').equals(itemId).toArray(),
    db.stockMovements.where('itemId').equals(itemId).toArray(),
  ]);
  if (!item) return;

  const stockMap = computeBatchStockMap(movements);

  await db.transaction('rw', [db.stockMovements, db.syncOutbox], async () => {
    for (const b of batches) {
      const qty = stockMap.get(b.id) ?? 0;
      if (qty > 0) {
        const mov: StockMovement = {
          id: crypto.randomUUID(),
          pharmacyId: settings.pharmacyId,
          itemId: item.id,
          batchId: b.id,
          type: 'ADJUSTMENT',
          qtyUnitsDelta: -qty,
          unitCostPaise: Math.round(b.ptrPaise / Math.max(1, item.packSize)),
          referenceType: 'ADJUSTMENT',
          referenceId: crypto.randomUUID(),
          reason: 'Marked Out of Stock',
          counterId: settings.counterId,
          createdAt: nowIso,
          createdBy: settings.activeUser.name,
        };
        await db.stockMovements.put(mov);
        await db.syncOutbox.put(makeOutboxItem('STOCK_MOVEMENT', mov.id, mov));
      }
    }
  });
}

export async function deleteItemRecord(itemId: string): Promise<void> {
  await db.transaction(
    'rw',
    [db.items, db.batches, db.stockMovements],
    async () => {
      await db.stockMovements.where('itemId').equals(itemId).delete();
      await db.batches.where('itemId').equals(itemId).delete();
      await db.items.delete(itemId);
    }
  );
}

export async function createCustomerRecord(params: {
  name: string;
  phone: string;
  age?: number;
  sex?: 'M' | 'F' | 'O';
  address?: string;
  openingDuePaise?: number;
  note?: string;
}): Promise<Customer> {
  const settings = await getSettings();
  const nowIso = new Date().toISOString();
  const customer: Customer = {
    id: crypto.randomUUID(),
    pharmacyId: settings.pharmacyId,
    name: params.name.trim(),
    phone: params.phone.trim(),
    age: params.age,
    sex: params.sex,
    address: params.address?.trim() || undefined,
    loyaltyPoints: 0,
    updatedAt: nowIso,
    updatedBy: settings.activeUser.name,
  };

  await db.transaction(
    'rw',
    [db.customers, db.customerLedger, db.syncOutbox],
    async () => {
      await db.customers.put(customer);
      await db.syncOutbox.put(makeOutboxItem('CUSTOMER', customer.id, customer));

      if (params.openingDuePaise && params.openingDuePaise > 0) {
        const entry: CustomerLedgerEntry = {
          id: crypto.randomUUID(),
          pharmacyId: settings.pharmacyId,
          customerId: customer.id,
          type: 'CREDIT_SALE',
          amountPaise: Math.round(params.openingDuePaise),
          paymentMode: 'CREDIT',
          note: params.note?.trim() || 'Opening balance due',
          createdAt: nowIso,
          createdBy: settings.activeUser.name,
        };
        await db.customerLedger.put(entry);
        await db.syncOutbox.put(makeOutboxItem('CUSTOMER_LEDGER', entry.id, entry));
      }
    }
  );
  return customer;
}

export async function deleteCustomerRecord(customerId: string): Promise<void> {
  await db.transaction('rw', [db.customers, db.customerLedger], async () => {
    await db.customerLedger.where('customerId').equals(customerId).delete();
    await db.customers.delete(customerId);
  });
}

export async function computeOpeningClosingStockForDate(
  dateStr: string
): Promise<DailyStockSnapshot> {
  const [items, batches, movements] = await Promise.all([
    db.items.toArray(),
    db.batches.toArray(),
    db.stockMovements.toArray(),
  ]);

  const itemPackMap = new Map(items.map((i) => [i.id, Math.max(1, i.packSize)]));
  const batchMap = new Map(batches.map((b) => [b.id, b]));

  const startOfDay = `${dateStr}T00:00:00.000Z`;
  const endOfDay = `${dateStr}T23:59:59.999Z`;

  const openQtyByBatch = new Map<string, number>();
  const closeQtyByBatch = new Map<string, number>();

  for (const m of movements) {
    if (m.createdAt < startOfDay) {
      openQtyByBatch.set(m.batchId, (openQtyByBatch.get(m.batchId) ?? 0) + m.qtyUnitsDelta);
    }
    if (m.createdAt <= endOfDay) {
      closeQtyByBatch.set(m.batchId, (closeQtyByBatch.get(m.batchId) ?? 0) + m.qtyUnitsDelta);
    }
  }

  let openingQtyBaseUnits = 0;
  let openingValuePtrPaise = 0;
  let openingValueMrpPaise = 0;
  let closingQtyBaseUnits = 0;
  let closingValuePtrPaise = 0;
  let closingValueMrpPaise = 0;

  for (const b of batches) {
    const pack = itemPackMap.get(b.itemId) ?? 1;
    const oq = openQtyByBatch.get(b.id) ?? 0;
    const cq = closeQtyByBatch.get(b.id) ?? 0;

    if (oq > 0) {
      openingQtyBaseUnits += oq;
      openingValuePtrPaise += Math.round((oq * b.ptrPaise) / pack);
      openingValueMrpPaise += Math.round((oq * b.mrpPaise) / pack);
    }
    if (cq > 0) {
      closingQtyBaseUnits += cq;
      closingValuePtrPaise += Math.round((cq * b.ptrPaise) / pack);
      closingValueMrpPaise += Math.round((cq * b.mrpPaise) / pack);
    }
  }

  // Fallback for any orphaned movement
  for (const [bId] of closeQtyByBatch) {
    if (!batchMap.has(bId)) continue;
  }

  const snapshot: DailyStockSnapshot = {
    date: dateStr,
    openingQtyBaseUnits,
    openingValuePtrPaise,
    openingValueMrpPaise,
    closingQtyBaseUnits,
    closingValuePtrPaise,
    closingValueMrpPaise,
    computedAt: new Date().toISOString(),
  };

  await db.dailyStockSnapshots.put(snapshot);
  return snapshot;
}
