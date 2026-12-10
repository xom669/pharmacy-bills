import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../dexie';
import { seedDemoFixturesForTests } from '../seed';
import {
  computeBatchStockMap,
  selectDefaultFefoBatch,
} from './inventoryHelpers';
import {
  computeOpeningClosingStockForDate,
  quickAddOrTallyStock,
  recordStockAdjustment,
  saveInvoiceTransaction,
  saveItemAndOptionalBatch,
  savePurchaseEntry,
  updateItemAndBatch,
} from './posRepository';
import { computeInvoice } from '@medpulse/shared';

describe('Dexie repository & FEFO rules', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await seedDemoFixturesForTests();
  });

  it('seeds 60 medicines with relative-date batches and movements', async () => {
    const items = await db.items.toArray();
    const batches = await db.batches.toArray();
    const movements = await db.stockMovements.toArray();
    expect(items.length).toBe(60);
    expect(batches.length).toBeGreaterThan(60);
    expect(movements.length).toBeGreaterThan(60);
  });

  it('selects earliest non-expired in-stock batch (FEFO) and skips expired batches', async () => {
    const azithralBatches = await db.batches.where('itemId').equals('item-07').toArray();
    const movements = await db.stockMovements.where('itemId').equals('item-07').toArray();
    const stockMap = computeBatchStockMap(movements);
    const chosen = selectDefaultFefoBatch(azithralBatches, stockMap, 90);
    expect(chosen).toBeDefined();
    expect(chosen?.expiryStatus).not.toBe('EXPIRED');
    expect(chosen?.batchNo).not.toContain('EXP');
  });

  it('enforces Schedule-H doctor/patient and deducts stock as movements', async () => {
    const item = (await db.items.get('item-01'))!;
    const batch = (await db.batches.where('itemId').equals('item-01').first())!;
    const computed = computeInvoice({
      discountMode: 'PER_ITEM',
      flatDiscountValue: 0,
      paymentMode: 'CASH',
      lines: [
        {
          lineId: 'l1',
          itemId: item.id,
          batchId: batch.id,
          itemName: item.name,
          schedule: item.schedule,
          batchNo: batch.batchNo,
          expiryDisplay: batch.expiryDisplay,
          qtyUnits: 2,
          packSize: item.packSize,
          isLoose: false,
          unitMrpPaise: batch.mrpPaise,
          ptrPerBaseUnitPaise: Math.round(batch.ptrPaise / item.packSize),
          discountPctBps: 1000,
          gstRateBps: item.gstRateBps,
        },
      ],
    });

    const settings = (await db.settings.get('default'))!;

    await expect(
      saveInvoiceTransaction({
        invoice: {
          id: 'inv-fail',
          pharmacyId: settings.pharmacyId,
          counterId: settings.counterId,
          createdAt: new Date().toISOString(),
          createdBy: settings.activeUser.name,
          pharmacySnapshot: settings.profile,
          customerName: 'Rajesh Patel',
          customerPhone: '9820144321',
          doctorName: '',
          discountMode: 'PER_ITEM',
          flatDiscountValue: 0,
          isIgst: false,
          paymentMode: 'CASH',
          paymentSplit: computed.paymentSplit,
          cashTenderedPaise: computed.netPayablePaise,
          changeDuePaise: 0,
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
        },
      })
    ).rejects.toThrow(/Schedule-H/);

    const saved = await saveInvoiceTransaction({
      invoice: {
        id: 'inv-ok',
        pharmacyId: settings.pharmacyId,
        counterId: settings.counterId,
        createdAt: new Date().toISOString(),
        createdBy: settings.activeUser.name,
        pharmacySnapshot: settings.profile,
        customerName: 'Rajesh Patel',
        customerPhone: '9820144321',
        doctorName: 'Dr. A. Verma',
        discountMode: 'PER_ITEM',
        flatDiscountValue: 0,
        isIgst: false,
        paymentMode: 'CASH',
        paymentSplit: computed.paymentSplit,
        cashTenderedPaise: computed.netPayablePaise,
        changeDuePaise: 0,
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
      },
    });

    expect(saved.status).toBe('SAVED');
    const regCount = await db.scheduleHRegister.count();
    expect(regCount).toBe(1);

    const today = new Date().toISOString().slice(0, 10);
    const snap = await computeOpeningClosingStockForDate(today);
    expect(snap.closingQtyBaseUnits).toBe(snap.openingQtyBaseUnits - 20);
  });

  it('adds strips + loose tablets and records manual physical tally accurately', async () => {
    const batch = (await db.batches.where('itemId').equals('item-01').first())!;
    const beforeMovs = await db.stockMovements.where('batchId').equals(batch.id).toArray();
    const beforeUnits = beforeMovs.reduce((s, m) => s + m.qtyUnitsDelta, 0);

    // Add 50 strips (packSize = 10) + 5 loose tablets = +505 base units
    const addRes = await quickAddOrTallyStock({
      itemId: 'item-01',
      mode: 'ADD',
      batchId: batch.id,
      packs: 50,
      looseUnits: 5,
    });
    expect(addRes.deltaUnits).toBe(505);
    expect(addRes.newBatchUnits).toBe(beforeUnits + 505);

    // Add 50 loose tablets directly
    const looseRes = await quickAddOrTallyStock({
      itemId: 'item-01',
      mode: 'ADD',
      batchId: batch.id,
      packs: 0,
      looseUnits: 50,
    });
    expect(looseRes.deltaUnits).toBe(50);
    expect(looseRes.newBatchUnits).toBe(beforeUnits + 555);

    // Manual physical tally: suppose shelf count is 60 strips + 2 tablets (= 602 units)
    const tallyRes = await quickAddOrTallyStock({
      itemId: 'item-01',
      mode: 'TALLY',
      batchId: batch.id,
      packs: 60,
      looseUnits: 2,
      reason: 'Shelf physical tally check',
    });
    expect(tallyRes.previousBatchUnits).toBe(beforeUnits + 555);
    expect(tallyRes.newBatchUnits).toBe(602);
    expect(tallyRes.deltaUnits).toBe(602 - (beforeUnits + 555));
  });

  it('creates an item with initial batch stock and appends multi-batch purchase lines with loose units', async () => {
    const nowIso = new Date().toISOString();
    const newId = 'item-opening-test';
    await saveItemAndOptionalBatch(
      {
        id: newId,
        pharmacyId: 'pharm-default-01',
        name: 'Opening Test Syrup',
        composition: 'Ambroxol 15mg',
        manufacturer: 'Cipla',
        category: 'Respiratory',
        hsnCode: '300490',
        gstRateBps: 1200,
        schedule: 'OTC',
        packSize: 10,
        packUnitLabel: 'Box',
        looseUnitLabel: 'Bottle',
        barcodes: [],
        rackLocation: 'Rack R-1',
        reorderLevelUnits: 15,
        defaultDiscountBps: 0,
        isRefrigerated: false,
        isNonReturnable: true,
        isActive: true,
        updatedAt: nowIso,
        updatedBy: 'Admin',
      },
      {
        batchNo: 'SYR01',
        expiryDate: '2027-12-31',
        qtyPacks: 2,
        qtyLoose: 5,
        ptrPaise: 45000,
        mrpPaise: 60000,
      }
    );

    const batches1 = await db.batches.where('itemId').equals(newId).toArray();
    expect(batches1.length).toBe(1);
    expect(batches1[0]?.batchNo).toBe('SYR01');

    await savePurchaseEntry({
      supplierName: 'Metro Pharma',
      purchaseBillNo: 'MP-777',
      purchaseDate: nowIso.slice(0, 10),
      lines: [
        {
          itemId: newId,
          batchNo: 'SYR02',
          expiryDate: '2028-06-30',
          qtyPacks: 1,
          qtyLoose: 3,
          ptrPaise: 46000,
          mrpPaise: 62000,
        },
      ],
    });

    const movs = await db.stockMovements.where('itemId').equals(newId).toArray();
    const totalUnits = movs.reduce((s, m) => s + m.qtyUnitsDelta, 0);
    expect(totalUnits).toBe(25 + 13);
  });

  it('adds 100 strips on creation, deducts automatically on billing, and supports manual adjustment & 0-batch edits', async () => {
    const nowIso = new Date().toISOString();
    const medId = 'item-100-strips';

    await saveItemAndOptionalBatch(
      {
        id: medId,
        pharmacyId: 'pharm-default-01',
        name: 'Medicine X',
        composition: 'Medicine X',
        manufacturer: 'Cipla',
        category: 'General',
        hsnCode: '3004',
        gstRateBps: 1200,
        schedule: 'OTC',
        packSize: 10,
        packUnitLabel: 'Strip',
        looseUnitLabel: 'Tab',
        barcodes: [],
        rackLocation: 'Rack A-1',
        reorderLevelUnits: 20,
        defaultDiscountBps: 0,
        isRefrigerated: false,
        isNonReturnable: false,
        isActive: true,
        updatedAt: nowIso,
        updatedBy: 'Admin',
      },
      {
        batchNo: '',
        expiryDate: '2028-12-31',
        qtyPacks: 100,
        qtyLoose: 0,
        ptrPaise: 5000,
        mrpPaise: 7000,
      }
    );

    const batches = await db.batches.where('itemId').equals(medId).toArray();
    expect(batches).toHaveLength(1);
    const batch = batches[0]!;

    let movs = await db.stockMovements.where('batchId').equals(batch.id).toArray();
    expect(movs.reduce((s, m) => s + m.qtyUnitsDelta, 0)).toBe(1000); // 100 strips * 10

    // Bill 5 strips -> automatically deducts 50 tablets (950 remaining = 95 strips)
    const settings = (await db.settings.get('default'))!;
    const computed = computeInvoice({
      discountMode: 'PER_ITEM',
      flatDiscountValue: 0,
      paymentMode: 'CASH',
      lines: [
        {
          lineId: 'l-medx',
          itemId: medId,
          batchId: batch.id,
          itemName: 'Medicine X',
          schedule: 'OTC',
          batchNo: batch.batchNo,
          expiryDisplay: batch.expiryDisplay,
          qtyUnits: 5,
          packSize: 10,
          isLoose: false,
          unitMrpPaise: batch.mrpPaise,
          ptrPerBaseUnitPaise: 500,
          discountPctBps: 0,
          gstRateBps: 1200,
        },
      ],
    });

    await saveInvoiceTransaction({
      invoice: {
        id: 'inv-medx-1',
        pharmacyId: settings.pharmacyId,
        counterId: settings.counterId,
        createdAt: nowIso,
        createdBy: settings.activeUser.name,
        pharmacySnapshot: settings.profile,
        customerName: 'Walk-in Customer',
        customerPhone: '',
        discountMode: 'PER_ITEM',
        flatDiscountValue: 0,
        isIgst: false,
        paymentMode: 'CASH',
        paymentSplit: computed.paymentSplit,
        cashTenderedPaise: computed.netPayablePaise,
        changeDuePaise: 0,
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
        hasScheduleH: false,
      },
    });

    movs = await db.stockMovements.where('batchId').equals(batch.id).toArray();
    expect(movs.reduce((s, m) => s + m.qtyUnitsDelta, 0)).toBe(950);

    // Manual adjustment: -50 tablets (damaged) -> 900 remaining
    await recordStockAdjustment({
      itemId: medId,
      batchId: batch.id,
      qtyUnitsDelta: -50,
      reason: 'Damaged 5 strips',
    });
    movs = await db.stockMovements.where('batchId').equals(batch.id).toArray();
    expect(movs.reduce((s, m) => s + m.qtyUnitsDelta, 0)).toBe(900);

    // Zero-batch item: Edit Item & TALLY should both create initial batch seamlessly
    const noBatchId = 'item-no-batch';
    const noBatchItem = {
      id: noBatchId,
      pharmacyId: settings.pharmacyId,
      name: 'Zero Batch Med',
      composition: 'Zero Batch Med',
      manufacturer: 'Generic',
      category: 'General',
      hsnCode: '3004',
      gstRateBps: 1200,
      schedule: 'OTC' as const,
      packSize: 10,
      packUnitLabel: 'Strip',
      looseUnitLabel: 'Tab',
      barcodes: [],
      rackLocation: 'Rack A-1',
      reorderLevelUnits: 10,
      defaultDiscountBps: 0,
      isRefrigerated: false,
      isNonReturnable: false,
      isActive: true,
      updatedAt: nowIso,
      updatedBy: 'Admin',
    };
    await saveItemAndOptionalBatch(noBatchItem);
    await updateItemAndBatch({
      item: noBatchItem,
      batchEdit: {
        batchId: '',
        batchNo: 'ZB01',
        expiryDate: '2028-06-30',
        mrpPaise: 5000,
        ptrPaise: 3500,
        targetQtyBaseUnits: 200,
      },
    });
    const createdBatches = await db.batches.where('itemId').equals(noBatchId).toArray();
    expect(createdBatches).toHaveLength(1);
    const zbMovs = await db.stockMovements.where('batchId').equals(createdBatches[0]!.id).toArray();
    expect(zbMovs.reduce((s, m) => s + m.qtyUnitsDelta, 0)).toBe(200);
  });
});
