import React from 'react';
import type { InvoiceViewModel, PrintFormatOptions } from '@medpulse/shared';
import { BrandLogo } from '../ui/BrandLogo';

interface ThermalReceiptProps {
  vm: InvoiceViewModel;
  options: PrintFormatOptions;
  widthMm?: 80 | 58;
  qrDataUrl?: string | null;
}

export const ThermalReceipt: React.FC<ThermalReceiptProps> = ({
  vm,
  options,
  widthMm = 80,
  qrDataUrl,
}) => {
  const fontSizeClass =
    options.fontSize === 'S'
      ? 'text-[10.5px]'
      : options.fontSize === 'L'
        ? 'text-[12.5px]'
        : 'text-[11.5px]';

  return (
    <div
      data-print-doc="thermal"
      style={{ width: `${widthMm}mm`, padding: '4mm' }}
      className={`bg-white text-black font-mono leading-snug relative ${fontSizeClass} ${
        options.showMarginGuides ? 'outline-1 outline-dashed outline-slate-400' : ''
      }`}
    >
      {vm.watermarkText && (
        <div className="text-center border border-black py-0.5 mb-2 font-bold text-[10px] tracking-wider">
          {vm.watermarkText}
        </div>
      )}

      {/* Header */}
      <div className="text-center space-y-0.5">
        {options.showLogo &&
          (vm.pharmacy.logoDataUrl ? (
            <img
              src={vm.pharmacy.logoDataUrl}
              alt="Logo"
              className="w-8 h-8 mx-auto object-contain grayscale contrast-200 mb-1"
            />
          ) : (
            <BrandLogo size={32} monochrome className="mx-auto mb-1" />
          ))}
        <div className="font-bold text-[13px] uppercase tracking-tight">
          {vm.pharmacy.name}
        </div>
        <div className="text-[10px]">{vm.pharmacy.address}</div>
        <div className="text-[10px]">
          DL: {vm.pharmacy.dlNo} | GSTIN: {vm.pharmacy.gstin}
        </div>
        <div className="text-[10px] font-bold">PH: {vm.pharmacy.phone}</div>
        {vm.copyLabel && (
          <div className="text-[10px] font-bold uppercase border-t border-b border-black py-0.5 mt-1">
            {vm.copyLabel}
          </div>
        )}
      </div>

      <div className="border-t border-dashed border-black my-2" />

      {/* Meta */}
      <div className="text-[10.5px] space-y-0.5">
        <div className="flex justify-between gap-2">
          <span>Inv: {vm.invoiceNo}</span>
          <span>{vm.counterId}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>{vm.dateTimeFormatted}</span>
          <span>Mode: {vm.paymentModeLabel}</span>
        </div>
        <div>
          Patient: <strong>{vm.customer.name}</strong>
          {vm.customer.ageSexDisplay ? ` (${vm.customer.ageSexDisplay})` : ''}
          {vm.customer.phone ? ` · ${vm.customer.phone}` : ''}
        </div>
        {vm.customer.doctorName && (
          <div>
            Doctor: <strong>{vm.customer.doctorName}</strong>
          </div>
        )}
      </div>

      <div className="border-t border-dashed border-black my-2" />

      {/* Two-line items */}
      <div className="space-y-1.5">
        <div className="flex justify-between font-bold text-[10px] border-b border-black pb-0.5">
          <span>ITEM / DETAILS</span>
          <span>AMT (₹)</span>
        </div>
        {vm.lines.map((line) => (
          <div key={line.lineId} className="space-y-0.5">
            <div className="font-bold break-words">
              {line.sl}. {line.itemName}
            </div>
            {options.showComposition && line.composition && (
              <div className="text-[9.5px] pl-3">{line.composition}</div>
            )}
            <div className="flex justify-between gap-1 text-[10px] pl-3 tabular-nums">
              <span>
                {line.qtyDisplay} × {line.mrpFormatted}
                {options.showBatch && line.batchNo !== '-' ? ` B:${line.batchNo}` : ''}
                {options.showExpiry && line.expiryDisplay !== '-'
                  ? ` E:${line.expiryDisplay}`
                  : ''}
                {line.discPercentFormatted !== '0.0%' ? ` -${line.discPercentFormatted}` : ''}
              </span>
              <span className="font-bold shrink-0">{line.netAmountFormatted}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="border-t border-dashed border-black my-2" />

      {/* Totals */}
      <div className="space-y-0.5 tabular-nums text-[10.5px]">
        <div className="flex justify-between">
          <span>Gross Subtotal ({vm.totals.itemCount} items):</span>
          <span>{vm.totals.grossSubtotalFormatted}</span>
        </div>
        {vm.totals.totalDiscountPaise > 0 && (
          <div className="flex justify-between">
            <span>Total Discount:</span>
            <span>-{vm.totals.totalDiscountFormatted}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Taxable Value:</span>
          <span>{vm.totals.netTaxableFormatted}</span>
        </div>
        {vm.isIgst ? (
          <div className="flex justify-between">
            <span>IGST Total:</span>
            <span>{vm.totals.totalIgstFormatted}</span>
          </div>
        ) : (
          <div className="flex justify-between">
            <span>CGST + SGST:</span>
            <span>
              {vm.totals.totalCgstFormatted} + {vm.totals.totalSgstFormatted}
            </span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Round Off:</span>
          <span>{vm.totals.roundOffFormatted}</span>
        </div>
        <div className="flex justify-between font-bold text-[14px] border-t border-b border-black py-1 my-1">
          <span>NET PAYABLE:</span>
          <span>{vm.totals.netPayableFormatted}</span>
        </div>
        {vm.totals.cashTenderedFormatted !== '₹0.00' && (
          <>
            <div className="flex justify-between">
              <span>Cash Tendered:</span>
              <span>{vm.totals.cashTenderedFormatted}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>Change Due:</span>
              <span>{vm.totals.changeDueFormatted}</span>
            </div>
          </>
        )}
      </div>

      {/* Compact GST Slab Table */}
      {options.showGstSummary && vm.slabs.length > 0 && (
        <>
          <div className="border-t border-dashed border-black my-2" />
          <div className="text-[9.5px] font-bold mb-0.5">GST SUMMARY</div>
          <table className="w-full text-[9.5px] tabular-nums">
            <thead>
              <tr className="border-b border-black">
                <th className="text-left">Slab</th>
                <th className="text-right">Taxable</th>
                <th className="text-right">{vm.isIgst ? 'IGST' : 'CGST+SGST'}</th>
              </tr>
            </thead>
            <tbody>
              {vm.slabs.map((s) => (
                <tr key={s.gstRatePercent}>
                  <td>{s.label}</td>
                  <td className="text-right">{s.taxableFormatted}</td>
                  <td className="text-right">
                    {vm.isIgst ? s.igstFormatted : `${s.cgstFormatted}+${s.sgstFormatted}`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {options.showAmountInWords && (
        <div className="mt-2 text-[9.5px] border-t border-dashed border-black pt-1">
          {vm.totals.amountInWords}
        </div>
      )}

      {options.showUpiQr && qrDataUrl && (
        <div className="mt-2 text-center">
          <img src={qrDataUrl} alt="UPI QR" className="w-24 h-24 mx-auto" />
          <div className="text-[9px]">Scan to Pay via UPI</div>
        </div>
      )}

      <div className="border-t border-dashed border-black my-2" />

      <div className="text-center text-[9.5px] space-y-1">
        {options.showTerms && <div>{vm.pharmacy.termsAndConditions}</div>}
        <div className="font-bold tracking-wider pt-1">*** GET WELL SOON ***</div>
      </div>

      {/* Cutter feed */}
      <div className="h-6" />
    </div>
  );
};
