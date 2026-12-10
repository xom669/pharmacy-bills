import { describe, expect, it } from 'vitest';
import { computeInvoice } from '../billing/computeInvoice.js';
import { buildInvoiceViewModel } from './buildInvoiceViewModel.js';
import { PHARMACY_NAME_FONTS, resolvePharmacyNameFontFamily } from './pharmacyFonts.js';
import type { InvoiceRecord } from '../types/domain.js';

describe('buildInvoiceViewModel', () => {
  it('produces identical totals for all print formats and draft/reprint labels', () => {
    const computed = computeInvoice({
      discountMode: 'PER_ITEM',
      flatDiscountValue: 0,
      paymentMode: 'CASH',
      cashTenderedPaise: 50000,
      lines: [
        {
          lineId: '1',
          itemName: 'Calpol 650mg',
          qtyUnits: 2,
          packSize: 15,
          isLoose: false,
          unitMrpPaise: 3350,
          discountPctBps: 0,
          gstRateBps: 1200,
        },
      ],
    });

    const record: InvoiceRecord = {
      id: 'inv-1',
      pharmacyId: 'pharm-1',
      counterId: 'COUNTER-01',
      invoiceNo: '01/12/26-06/00-PM-00001',
      status: 'SAVED',
      createdAt: '2026-12-01T12:30:00.000Z',
      createdBy: 'Pharmacist',
      pharmacySnapshot: {
        name: 'MedPulse Pharmacy',
        address: 'Mumbai',
        phone: '9820011223',
        dlNo: '20B/21B-MH-10293',
        gstin: '27AABCM8291Q1ZP',
        stateCode: '27',
        stateName: 'Maharashtra',
        upiId: 'medpulse@upi',
        termsAndConditions: 'Goods once sold will not be taken back.',
      },
      customerName: 'Rajesh Patel',
      customerPhone: '9820144321',
      discountMode: 'PER_ITEM',
      flatDiscountValue: 0,
      isIgst: false,
      paymentMode: 'CASH',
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

    const thermalVm = buildInvoiceViewModel(record, { copyLabel: 'NONE' });
    const a5Vm = buildInvoiceViewModel(record, { copyLabel: 'CUSTOMER COPY' });
    const a4Vm = buildInvoiceViewModel(record, { isReprint: true });

    expect(thermalVm.totals.netPayablePaise).toBe(6700);
    expect(a5Vm.totals.netPayableFormatted).toBe(thermalVm.totals.netPayableFormatted);
    expect(a4Vm.totals.netTaxableFormatted).toBe(thermalVm.totals.netTaxableFormatted);
    expect(a4Vm.copyLabel).toBe('DUPLICATE');
    expect(thermalVm.upiUri).toContain('pa=medpulse%40upi');
    expect(thermalVm.upiUri).toContain('am=67.00');
  });

  it('resolves pharmacy name font stacks cleanly and forwards nameFontFamily in view model', () => {
    expect(PHARMACY_NAME_FONTS.length).toBeGreaterThanOrEqual(5);
    expect(resolvePharmacyNameFontFamily('CLASSIC_SERIF')).toContain('Georgia');
    expect(resolvePharmacyNameFontFamily(undefined)).toContain('Inter');

    const computed = computeInvoice({
      discountMode: 'PER_ITEM',
      flatDiscountValue: 0,
      paymentMode: 'CASH',
      cashTenderedPaise: 5000,
      lines: [
        {
          lineId: '1',
          itemName: 'Dolo 650',
          qtyUnits: 1,
          packSize: 15,
          isLoose: false,
          unitMrpPaise: 3000,
          discountPctBps: 0,
          gstRateBps: 1200,
        },
      ],
    });
    const record: InvoiceRecord = {
      id: 'inv-2',
      pharmacyId: 'pharm-1',
      counterId: 'COUNTER-01',
      invoiceNo: 'INV-2',
      status: 'SAVED',
      createdAt: '2026-12-01T12:30:00.000Z',
      createdBy: 'Pharmacist',
      pharmacySnapshot: {
        name: 'Apollo Medico',
        nameFontFamily: 'MONO_RECEIPT',
        address: 'Kolkata',
        phone: '9800000000',
        dlNo: 'WB-100',
        gstin: '19AABCM8291Q1ZP',
        stateCode: '19',
        stateName: 'West Bengal',
        termsAndConditions: 'Thank you.',
      },
      customerName: 'Walk-in',
      customerPhone: '',
      discountMode: 'PER_ITEM',
      flatDiscountValue: 0,
      isIgst: false,
      paymentMode: 'CASH',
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

    const vm = buildInvoiceViewModel(record);
    expect(vm.pharmacy.nameFontFamily).toBe('MONO_RECEIPT');
  });
});
