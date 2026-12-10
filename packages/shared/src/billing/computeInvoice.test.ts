import { describe, expect, it } from 'vitest';
import { amountInWords, formatInr } from './amountInWords.js';
import { computeInvoice } from './computeInvoice.js';
import {
  formatInvoiceNumber,
  sanitizeInvoiceNumberForFile,
} from './invoiceNumber.js';

describe('computeInvoice', () => {
  it('reconciles the golden test fixture from §5.5 to the exact paisa', () => {
    const result = computeInvoice({
      discountMode: 'PER_ITEM',
      flatDiscountValue: 0,
      paymentMode: 'CASH',
      cashTenderedPaise: 150000,
      lines: [
        {
          lineId: 'l1',
          itemName: 'Augmentin 625 Duo Tablet',
          schedule: 'H',
          qtyUnits: 2,
          packSize: 10,
          isLoose: false,
          unitMrpPaise: 22350,
          ptrPerBaseUnitPaise: 1600,
          discountPctBps: 1000,
          gstRateBps: 1200,
        },
        {
          lineId: 'l2',
          itemName: 'Pan-D Capsule (SR)',
          schedule: 'H',
          qtyUnits: 3,
          packSize: 15,
          isLoose: false,
          unitMrpPaise: 19900,
          ptrPerBaseUnitPaise: 900,
          discountPctBps: 1500,
          gstRateBps: 1200,
        },
        {
          lineId: 'l3',
          itemName: 'Telma 40mg Tablet',
          schedule: 'H',
          qtyUnits: 2,
          packSize: 15,
          isLoose: false,
          unitMrpPaise: 14850,
          ptrPerBaseUnitPaise: 700,
          discountPctBps: 1200,
          gstRateBps: 1200,
        },
        {
          lineId: 'l4',
          itemName: 'Calpol 650mg Tablet',
          schedule: 'OTC',
          qtyUnits: 3,
          packSize: 15,
          isLoose: false,
          unitMrpPaise: 3350,
          ptrPerBaseUnitPaise: 150,
          discountPctBps: 0,
          gstRateBps: 1200,
        },
        {
          lineId: 'l5',
          itemName: 'Cetirizine 10mg Tablet',
          schedule: 'OTC',
          qtyUnits: 2,
          packSize: 10,
          isLoose: false,
          unitMrpPaise: 2150,
          ptrPerBaseUnitPaise: 120,
          discountPctBps: 500,
          gstRateBps: 500,
        },
      ],
    });

    expect(result.lines.map((l) => l.lineNetPaise)).toEqual([
      40230, 50745, 26136, 10050, 4085,
    ]);
    expect(result.netBeforeRoundPaise).toBe(131246);
    expect(result.lines.map((l) => l.taxablePaise)).toEqual([
      35920, 45308, 23336, 8973, 3890,
    ]);
    expect(result.netTaxablePaise).toBe(117427);

    const slab5 = result.gstSlabs.find((s) => s.gstRatePercent === 5);
    const slab12 = result.gstSlabs.find((s) => s.gstRatePercent === 12);
    expect(slab12?.taxablePaise).toBe(113537);
    expect(slab12?.totalTaxPaise).toBe(13624);
    expect(slab5?.taxablePaise).toBe(3890);
    expect(slab5?.totalTaxPaise).toBe(195);

    expect(result.roundOffPaise).toBe(-46);
    expect(result.netPayablePaise).toBe(131200);
    expect(result.changeDuePaise).toBe(18800);
    expect(result.hasScheduleH).toBe(true);
    expect(result.amountInWords).toBe('Rupees One Thousand Three Hundred Twelve Only');
  });

  it('distributes flat amount discount proportionally with exact paise conservation', () => {
    const result = computeInvoice({
      discountMode: 'FLAT_AMOUNT',
      flatDiscountValue: 1000, // ₹10.00
      paymentMode: 'UPI',
      lines: [
        {
          lineId: 'a',
          itemName: 'Item A',
          qtyUnits: 1,
          packSize: 10,
          isLoose: false,
          unitMrpPaise: 10000,
          discountPctBps: 5000, // ignored in flat mode
          gstRateBps: 1200,
        },
        {
          lineId: 'b',
          itemName: 'Item B',
          qtyUnits: 1,
          packSize: 10,
          isLoose: false,
          unitMrpPaise: 20000,
          discountPctBps: 0,
          gstRateBps: 500,
        },
      ],
    });

    expect(result.totalDiscountPaise).toBe(1000);
    const sumLineDisc = result.lines.reduce((s, l) => s + l.lineDiscountPaise, 0);
    expect(sumLineDisc).toBe(1000);
    expect(result.lines[0]?.lineDiscountPaise).toBe(333);
    expect(result.lines[1]?.lineDiscountPaise).toBe(667);
  });

  it('distributes flat percentage discount across items cleanly', () => {
    const result = computeInvoice({
      discountMode: 'FLAT_PERCENT',
      flatDiscountValue: 1000, // 10%
      paymentMode: 'CASH',
      lines: [
        {
          lineId: 'a',
          itemName: 'Item A',
          qtyUnits: 1,
          packSize: 10,
          isLoose: false,
          unitMrpPaise: 15000,
          discountPctBps: 0,
          gstRateBps: 1200,
        },
        {
          lineId: 'b',
          itemName: 'Item B',
          qtyUnits: 1,
          packSize: 10,
          isLoose: false,
          unitMrpPaise: 5000,
          discountPctBps: 0,
          gstRateBps: 1200,
        },
      ],
    });

    expect(result.grossSubtotalPaise).toBe(20000);
    expect(result.totalDiscountPaise).toBe(2000);
    expect(result.netBeforeRoundPaise).toBe(18000);
    expect(result.netPayablePaise).toBe(18000);
  });

  it('supports loose unit billing and base unit deduction', () => {
    const result = computeInvoice({
      discountMode: 'PER_ITEM',
      flatDiscountValue: 0,
      paymentMode: 'CASH',
      lines: [
        {
          lineId: 'loose1',
          itemName: 'Augmentin 625',
          qtyUnits: 5,
          packSize: 10,
          isLoose: true,
          unitLabel: 'Tab',
          unitMrpPaise: 22350, // ₹223.50 per 10-tab strip
          ptrPerBaseUnitPaise: 1600,
          discountPctBps: 0,
          gstRateBps: 1200,
        },
      ],
    });

    expect(result.lines[0]?.baseUnitsDeducted).toBe(5);
    expect(result.lines[0]?.lineGrossPaise).toBe(11175); // half of 22350
    expect(result.totalCogsPaise).toBe(8000);
  });

  it('supports IGST mode for inter-state invoices', () => {
    const result = computeInvoice({
      discountMode: 'PER_ITEM',
      flatDiscountValue: 0,
      isIgst: true,
      paymentMode: 'CARD',
      lines: [
        {
          lineId: 'igst1',
          itemName: 'Dolo 650',
          qtyUnits: 1,
          packSize: 15,
          isLoose: false,
          unitMrpPaise: 11200,
          discountPctBps: 0,
          gstRateBps: 1200,
        },
      ],
    });

    expect(result.totalCgstPaise).toBe(0);
    expect(result.totalSgstPaise).toBe(0);
    expect(result.totalIgstPaise).toBe(1200);
    expect(result.totalTaxPaise).toBe(1200);
  });
});

describe('amountInWords & invoiceNumber', () => {
  it('formats Indian lakh/crore words and INR currency', () => {
    expect(amountInWords(12500000)).toBe('Rupees One Lakh Twenty Five Thousand Only');
    expect(formatInr(131200)).toBe('₹1,312.00');
  });

  it('formats and sanitizes invoice numbers', () => {
    const d = new Date(2026, 11, 1, 17, 49);
    const inv = formatInvoiceNumber(d, 1, 'INV-');
    expect(inv).toBe('INV-01/12/26-05/49-PM-00001');
    expect(sanitizeInvoiceNumberForFile(inv)).toBe('INV-01-12-26-05-49-PM-00001');
  });
});
