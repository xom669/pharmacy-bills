import React from 'react';
import {
  resolvePharmacyNameFontFamily,
  type InvoiceViewModel,
  type PrintFormatOptions,
} from '@medpulse/shared';
import { PrintBillLogo } from './PrintBillLogo';

interface A5InvoiceProps {
  vm: InvoiceViewModel;
  options: PrintFormatOptions;
  qrDataUrl?: string | null;
}

const ROWS_PER_PAGE = 9;

export function paginateLines<T>(lines: T[], perPage: number): T[][] {
  if (lines.length === 0) return [[]];
  const pages: T[][] = [];
  for (let i = 0; i < lines.length; i += perPage) {
    pages.push(lines.slice(i, i + perPage));
  }
  return pages;
}

export const A5Invoice: React.FC<A5InvoiceProps> = ({ vm, options, qrDataUrl }) => {
  const pages = paginateLines(vm.lines, ROWS_PER_PAGE);
  const textSize =
    options.fontSize === 'S'
      ? 'text-[9.5px]'
      : options.fontSize === 'L'
        ? 'text-[11.5px]'
        : 'text-[10.5px]';

  return (
    <div data-print-doc="a5" className="space-y-4">
      {pages.map((pageLines, pageIdx) => {
        const isLast = pageIdx === pages.length - 1;
        return (
          <div
            key={pageIdx}
            style={{ width: '194mm', minHeight: '132mm', padding: '4mm' }}
            className={`bg-white text-slate-900 font-sans relative flex flex-col justify-between border border-slate-300 ${textSize} ${
              pageIdx < pages.length - 1 ? 'break-after-page' : ''
            } ${options.showMarginGuides ? 'outline-1 outline-dashed outline-teal-500' : ''}`}
          >
            {vm.watermarkText && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-15">
                <span className="text-3xl font-black tracking-widest -rotate-12 border-4 border-red-700 text-red-700 px-6 py-2">
                  {vm.watermarkText}
                </span>
              </div>
            )}

            <div>
              {/* Header Band */}
              <div className="flex items-start justify-between border-b-2 border-slate-800 pb-1.5 mb-1.5 break-inside-avoid">
                <div className="flex items-start gap-2.5 min-w-0">
                  {options.showLogo && (
                    <PrintBillLogo logoDataUrl={vm.pharmacy.logoDataUrl} variant="a5" />
                  )}
                  <div className="min-w-0">
                    <div
                      className="text-sm font-bold text-slate-900 leading-tight break-words"
                      style={{ fontFamily: resolvePharmacyNameFontFamily(vm.pharmacy.nameFontFamily) }}
                    >
                      {vm.pharmacy.name}
                    </div>
                    <div className="text-[9.5px] text-slate-600">{vm.pharmacy.address}</div>
                    <div className="text-[9.5px] font-mono text-slate-700">
                      DL: {vm.pharmacy.dlNo} · GSTIN: {vm.pharmacy.gstin} · Ph: {vm.pharmacy.phone}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-xs font-bold uppercase tracking-wider text-primary">
                    TAX INVOICE
                  </div>
                  {vm.copyLabel && (
                    <div className="text-[9px] font-mono font-bold uppercase text-slate-600">
                      {vm.copyLabel}
                    </div>
                  )}
                  <div className="font-mono text-[10px] font-bold">No: {vm.invoiceNo}</div>
                  <div className="font-mono text-[9.5px] text-slate-600">
                    {vm.dateTimeFormatted} · {vm.paymentModeLabel}
                  </div>
                </div>
              </div>

              {/* Customer + Doctor Strip */}
              <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded px-2 py-1 mb-1.5 text-[10px]">
                <div>
                  <span className="text-slate-500">Patient:</span>{' '}
                  <strong>{vm.customer.name}</strong>
                  {vm.customer.phone ? ` · ${vm.customer.phone}` : ''}
                  {vm.customer.ageSexDisplay ? ` (${vm.customer.ageSexDisplay})` : ''}
                </div>
                {vm.customer.doctorName && (
                  <div>
                    <span className="text-slate-500">Doctor:</span>{' '}
                    <strong>{vm.customer.doctorName}</strong>
                  </div>
                )}
              </div>

              {/* Item Table */}
              <table className="w-full border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 text-[9px] uppercase font-bold text-slate-700 border-b border-slate-300">
                    <th className="px-1.5 py-1 text-center border-r border-slate-300 w-7">SL</th>
                    <th className="px-1.5 py-1 text-left border-r border-slate-300">
                      Description
                    </th>
                    <th className="px-1.5 py-1 text-center border-r border-slate-300 w-16">Qty</th>
                    {options.showBatch && (
                      <th className="px-1.5 py-1 text-center border-r border-slate-300 w-16">
                        Batch
                      </th>
                    )}
                    {options.showExpiry && (
                      <th className="px-1.5 py-1 text-center border-r border-slate-300 w-12">
                        Exp
                      </th>
                    )}
                    <th className="px-1.5 py-1 text-right border-r border-slate-300 w-14">MRP</th>
                    <th className="px-1.5 py-1 text-right border-r border-slate-300 w-12">Disc%</th>
                    <th className="px-1.5 py-1 text-right border-r border-slate-300 w-16">
                      Taxable
                    </th>
                    <th className="px-1.5 py-1 text-center border-r border-slate-300 w-10">
                      GST%
                    </th>
                    <th className="px-1.5 py-1 text-right w-16">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                  {pageLines.map((line) => (
                    <tr key={line.lineId} className="break-inside-avoid">
                      <td className="px-1.5 py-1 text-center border-r border-slate-200">
                        {line.sl}
                      </td>
                      <td className="px-1.5 py-1 font-sans border-r border-slate-200">
                        <div className="font-semibold text-slate-900">{line.itemName}</div>
                        {options.showComposition && line.composition && (
                          <div className="text-[8.5px] text-slate-500 truncate max-w-[220px]">
                            {line.composition}
                            {options.showHsn ? ` · HSN ${line.hsnCode}` : ''}
                          </div>
                        )}
                      </td>
                      <td className="px-1.5 py-1 text-center border-r border-slate-200">
                        {line.qtyDisplay}
                      </td>
                      {options.showBatch && (
                        <td className="px-1.5 py-1 text-center border-r border-slate-200">
                          {line.batchNo}
                        </td>
                      )}
                      {options.showExpiry && (
                        <td className="px-1.5 py-1 text-center border-r border-slate-200">
                          {line.expiryDisplay}
                        </td>
                      )}
                      <td className="px-1.5 py-1 text-right border-r border-slate-200">
                        {line.mrpFormatted}
                      </td>
                      <td className="px-1.5 py-1 text-right border-r border-slate-200">
                        {line.discPercentFormatted}
                      </td>
                      <td className="px-1.5 py-1 text-right border-r border-slate-200">
                        {line.taxableFormatted}
                      </td>
                      <td className="px-1.5 py-1 text-center border-r border-slate-200">
                        {line.gstPercentFormatted}
                      </td>
                      <td className="px-1.5 py-1 text-right font-bold">
                        {line.netAmountFormatted}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Footer: Continued or Final Totals */}
            <div className="pt-2">
              {!isLast ? (
                <div className="flex justify-between items-center text-[10px] font-semibold text-slate-600 border-t border-slate-300 pt-1">
                  <span>Continued on next page…</span>
                  <span className="font-mono">
                    Page {pageIdx + 1} of {pages.length}
                  </span>
                </div>
              ) : (
                <div className="border-t-2 border-slate-800 pt-1.5 space-y-1.5">
                  <div className="grid grid-cols-12 gap-2 items-start">
                    <div className="col-span-7">
                      {options.showGstSummary && vm.slabs.length > 0 && (
                        <table className="w-full border border-slate-300 text-[9px] font-mono tabular-nums">
                          <thead>
                            <tr className="bg-slate-100 border-b border-slate-300">
                              <th className="px-1 py-0.5 text-left">GST%</th>
                              <th className="px-1 py-0.5 text-right">Taxable</th>
                              {vm.isIgst ? (
                                <th className="px-1 py-0.5 text-right">IGST</th>
                              ) : (
                                <>
                                  <th className="px-1 py-0.5 text-right">CGST</th>
                                  <th className="px-1 py-0.5 text-right">SGST</th>
                                </>
                              )}
                              <th className="px-1 py-0.5 text-right">Tax</th>
                            </tr>
                          </thead>
                          <tbody>
                            {vm.slabs.map((s) => (
                              <tr key={s.gstRatePercent} className="border-b border-slate-200">
                                <td className="px-1 py-0.5">{s.label}</td>
                                <td className="px-1 py-0.5 text-right">{s.taxableFormatted}</td>
                                {vm.isIgst ? (
                                  <td className="px-1 py-0.5 text-right">{s.igstFormatted}</td>
                                ) : (
                                  <>
                                    <td className="px-1 py-0.5 text-right">{s.cgstFormatted}</td>
                                    <td className="px-1 py-0.5 text-right">{s.sgstFormatted}</td>
                                  </>
                                )}
                                <td className="px-1 py-0.5 text-right font-bold">
                                  {s.totalTaxFormatted}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      {options.showAmountInWords && (
                        <div className="mt-1 text-[9.5px] font-semibold">
                          {vm.totals.amountInWords}
                        </div>
                      )}
                    </div>

                    <div className="col-span-5 font-mono tabular-nums text-[10px] space-y-0.5 border border-slate-300 rounded p-1.5 bg-slate-50">
                      <div className="flex justify-between">
                        <span>Gross / Disc:</span>
                        <span>
                          {vm.totals.grossSubtotalFormatted} / -{vm.totals.totalDiscountFormatted}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Taxable / Tax:</span>
                        <span>
                          {vm.totals.netTaxableFormatted} / {vm.totals.totalTaxFormatted}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Round Off:</span>
                        <span>{vm.totals.roundOffFormatted}</span>
                      </div>
                      <div className="flex justify-between text-xs font-bold border-t border-slate-400 pt-0.5 text-primary">
                        <span>NET PAYABLE:</span>
                        <span>{vm.totals.netPayableFormatted}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-end justify-between text-[8.5px] text-slate-600 pt-1">
                    <div className="max-w-[65%]">
                      {options.showTerms && vm.pharmacy.termsAndConditions}
                    </div>
                    {options.showUpiQr && qrDataUrl && (
                      <img src={qrDataUrl} alt="UPI QR" className="w-11 h-11" />
                    )}
                    <div className="text-right">
                      <div className="font-semibold text-slate-800">
                        For {vm.pharmacy.name}
                      </div>
                      <div className="mt-3 border-t border-slate-400 pt-0.5">
                        Authorised Signatory · Page {pageIdx + 1} of {pages.length}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
