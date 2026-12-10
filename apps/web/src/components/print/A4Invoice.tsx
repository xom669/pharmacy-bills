import React from 'react';
import type { InvoiceViewModel, PrintFormatOptions } from '@medpulse/shared';
import { BrandLogo } from '../ui/BrandLogo';
import { paginateLines } from './A5Invoice';

interface A4InvoiceProps {
  vm: InvoiceViewModel;
  options: PrintFormatOptions;
  qrDataUrl?: string | null;
}

const ROWS_PER_PAGE = 22;

export const A4Invoice: React.FC<A4InvoiceProps> = ({ vm, options, qrDataUrl }) => {
  const pages = paginateLines(vm.lines, ROWS_PER_PAGE);
  const textSize =
    options.fontSize === 'S'
      ? 'text-[10px]'
      : options.fontSize === 'L'
        ? 'text-[12px]'
        : 'text-[11px]';

  return (
    <div data-print-doc="a4" className="space-y-4">
      {pages.map((pageLines, pageIdx) => {
        const isLast = pageIdx === pages.length - 1;
        return (
          <div
            key={pageIdx}
            style={{ width: '186mm', minHeight: '273mm', padding: '4mm' }}
            className={`bg-white text-slate-900 font-sans relative flex flex-col justify-between border border-slate-400 ${textSize} ${
              pageIdx < pages.length - 1 ? 'break-after-page' : ''
            } ${options.showMarginGuides ? 'outline-1 outline-dashed outline-teal-500' : ''}`}
          >
            {vm.watermarkText && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-15">
                <span className="text-4xl font-black tracking-widest -rotate-12 border-4 border-red-700 text-red-700 px-8 py-3">
                  {vm.watermarkText}
                </span>
              </div>
            )}

            <div>
              {/* Top Title Bar */}
              <div className="flex items-center justify-between border-b-2 border-slate-900 pb-1 mb-2">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-600">
                  GST TAX INVOICE
                </span>
                <span className="text-sm font-black tracking-widest uppercase">
                  TAX INVOICE
                </span>
                <span className="text-[10px] font-mono font-bold uppercase text-slate-700">
                  {vm.copyLabel || 'ORIGINAL'}
                </span>
              </div>

              {/* Pharmacy Block & Invoice Meta */}
              <div className="grid grid-cols-12 border border-slate-400 mb-2">
                <div className="col-span-7 p-2 border-r border-slate-400 flex items-start gap-2.5">
                  {options.showLogo &&
                    (vm.pharmacy.logoDataUrl ? (
                      <img
                        src={vm.pharmacy.logoDataUrl}
                        alt="Pharmacy Logo"
                        className="w-11 h-11 object-contain shrink-0"
                      />
                    ) : (
                      <BrandLogo size={44} />
                    ))}
                  <div>
                    <div className="text-base font-bold text-slate-900 uppercase leading-tight">
                      {vm.pharmacy.name}
                    </div>
                    <div className="text-[10px] text-slate-700 mt-0.5">
                      {vm.pharmacy.address}
                    </div>
                    <div className="text-[10px] font-mono mt-0.5">
                      Ph: {vm.pharmacy.phone} · State: {vm.pharmacy.stateName}
                    </div>
                    <div className="text-[10px] font-mono font-semibold mt-0.5">
                      D.L. No: {vm.pharmacy.dlNo} | GSTIN: {vm.pharmacy.gstin}
                    </div>
                  </div>
                </div>

                <div className="col-span-5 p-2 text-[10px] space-y-0.5 bg-slate-50/50">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Inv. No.:</span>
                    <span className="font-mono font-bold text-slate-900">{vm.invoiceNo}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Date:</span>
                    <span className="font-mono font-semibold">{vm.dateFormatted}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Time:</span>
                    <span className="font-mono font-semibold">{vm.timeFormatted}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Payment Mode:</span>
                    <span className="font-mono font-bold">{vm.paymentModeLabel}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Counter:</span>
                    <span className="font-mono">{vm.counterId}</span>
                  </div>
                </div>
              </div>

              {/* Party / Customer Strip */}
              <div className="grid grid-cols-12 border border-slate-400 mb-2 p-2 text-[10px] bg-slate-50/40">
                <div className="col-span-7 space-y-0.5">
                  <div>
                    <span className="text-slate-500">Party / Patient:</span>{' '}
                    <strong className="text-slate-900">{vm.customer.name}</strong>
                    {vm.customer.ageSexDisplay ? ` (${vm.customer.ageSexDisplay})` : ''}
                  </div>
                  {vm.customer.address && (
                    <div>
                      <span className="text-slate-500">Address:</span> {vm.customer.address}
                    </div>
                  )}
                </div>
                <div className="col-span-5 space-y-0.5 text-right font-mono">
                  <div>Ph: {vm.customer.phone || '-'}</div>
                  {vm.customer.dlNo && <div>D.L. No: {vm.customer.dlNo}</div>}
                  {vm.customer.doctorName && (
                    <div className="font-sans">
                      Prescribed by: <strong>{vm.customer.doctorName}</strong>
                    </div>
                  )}
                </div>
              </div>

              {/* Item Table (modelled on real tax invoice) */}
              <table className="w-full border-collapse border border-slate-400">
                <thead>
                  <tr className="bg-slate-100 text-[9px] uppercase font-bold text-slate-800 border-b border-slate-400">
                    <th className="px-1 py-1.5 text-center border-r border-slate-300 w-7">SL</th>
                    <th className="px-1 py-1.5 text-center border-r border-slate-300 w-16">Qty</th>
                    <th className="px-1.5 py-1.5 text-left border-r border-slate-300">
                      Item Description
                    </th>
                    {options.showBatch && (
                      <th className="px-1 py-1.5 text-center border-r border-slate-300 w-16">
                        Batch
                      </th>
                    )}
                    {options.showExpiry && (
                      <th className="px-1 py-1.5 text-center border-r border-slate-300 w-12">
                        Exp
                      </th>
                    )}
                    <th className="px-1 py-1.5 text-right border-r border-slate-300 w-14">MRP</th>
                    <th className="px-1 py-1.5 text-right border-r border-slate-300 w-14">Rate</th>
                    <th className="px-1 py-1.5 text-right border-r border-slate-300 w-11">Disc%</th>
                    {vm.isIgst ? (
                      <th className="px-1 py-1.5 text-center border-r border-slate-300 w-12">
                        IGST%
                      </th>
                    ) : (
                      <>
                        <th className="px-1 py-1.5 text-center border-r border-slate-300 w-11">
                          SGST%
                        </th>
                        <th className="px-1 py-1.5 text-center border-r border-slate-300 w-11">
                          CGST%
                        </th>
                      </>
                    )}
                    <th className="px-1.5 py-1.5 text-right w-16">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 font-mono tabular-nums text-[10px]">
                  {pageLines.map((line) => (
                    <tr key={line.lineId} className="break-inside-avoid">
                      <td className="px-1 py-1 text-center border-r border-slate-200">
                        {line.sl}
                      </td>
                      <td className="px-1 py-1 text-center border-r border-slate-200">
                        {line.qtyDisplay}
                      </td>
                      <td className="px-1.5 py-1 font-sans border-r border-slate-200">
                        <div className="font-semibold text-slate-900">{line.itemName}</div>
                        {(options.showComposition || options.showHsn) && (
                          <div className="text-[8.5px] text-slate-500">
                            {options.showComposition ? line.composition : ''}
                            {options.showHsn ? ` · HSN: ${line.hsnCode}` : ''}
                          </div>
                        )}
                      </td>
                      {options.showBatch && (
                        <td className="px-1 py-1 text-center border-r border-slate-200">
                          {line.batchNo}
                        </td>
                      )}
                      {options.showExpiry && (
                        <td className="px-1 py-1 text-center border-r border-slate-200">
                          {line.expiryDisplay}
                        </td>
                      )}
                      <td className="px-1 py-1 text-right border-r border-slate-200">
                        {line.mrpFormatted}
                      </td>
                      <td className="px-1 py-1 text-right border-r border-slate-200">
                        {line.taxableRateFormatted}
                      </td>
                      <td className="px-1 py-1 text-right border-r border-slate-200">
                        {line.discPercentFormatted}
                      </td>
                      {vm.isIgst ? (
                        <td className="px-1 py-1 text-center border-r border-slate-200">
                          {line.igstPercentFormatted}
                        </td>
                      ) : (
                        <>
                          <td className="px-1 py-1 text-center border-r border-slate-200">
                            {line.sgstPercentFormatted}
                          </td>
                          <td className="px-1 py-1 text-center border-r border-slate-200">
                            {line.cgstPercentFormatted}
                          </td>
                        </>
                      )}
                      <td className="px-1.5 py-1 text-right font-bold">
                        {line.netAmountFormatted}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div className="pt-2">
              {!isLast ? (
                <div className="flex justify-between items-center border-t border-slate-400 pt-1 text-[10px] font-semibold">
                  <span>Continued on Page {pageIdx + 2}…</span>
                  <span className="font-mono">
                    Page {pageIdx + 1} of {pages.length}
                  </span>
                </div>
              ) : (
                <div className="border-t-2 border-slate-900 pt-2 space-y-2">
                  <div className="grid grid-cols-12 gap-2 items-start">
                    {/* Left: Slab summary + Amount in words */}
                    <div className="col-span-8 space-y-1.5">
                      <div className="text-[10px] font-semibold">
                        Total Items: <span className="font-mono">{vm.totals.itemCount}</span>
                      </div>
                      {options.showGstSummary && vm.slabs.length > 0 && (
                        <table className="w-full border-collapse border border-slate-400 text-[9.5px] font-mono tabular-nums">
                          <thead>
                            <tr className="bg-slate-100 border-b border-slate-400">
                              <th className="px-1.5 py-1 text-left border-r border-slate-300">
                                GST Slab
                              </th>
                              <th className="px-1.5 py-1 text-right border-r border-slate-300">
                                Sub-total
                              </th>
                              <th className="px-1.5 py-1 text-right border-r border-slate-300">
                                Discount
                              </th>
                              <th className="px-1.5 py-1 text-right border-r border-slate-300">
                                Taxable
                              </th>
                              {vm.isIgst ? (
                                <th className="px-1.5 py-1 text-right border-r border-slate-300">
                                  IGST
                                </th>
                              ) : (
                                <>
                                  <th className="px-1.5 py-1 text-right border-r border-slate-300">
                                    SGST
                                  </th>
                                  <th className="px-1.5 py-1 text-right border-r border-slate-300">
                                    CGST
                                  </th>
                                </>
                              )}
                              <th className="px-1.5 py-1 text-right">Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            {vm.slabs.map((s) => (
                              <tr key={s.gstRatePercent} className="border-b border-slate-200">
                                <td className="px-1.5 py-0.5 border-r border-slate-200">
                                  {s.label}
                                </td>
                                <td className="px-1.5 py-0.5 text-right border-r border-slate-200">
                                  {s.grossFormatted}
                                </td>
                                <td className="px-1.5 py-0.5 text-right border-r border-slate-200">
                                  {s.discountFormatted}
                                </td>
                                <td className="px-1.5 py-0.5 text-right border-r border-slate-200">
                                  {s.taxableFormatted}
                                </td>
                                {vm.isIgst ? (
                                  <td className="px-1.5 py-0.5 text-right border-r border-slate-200">
                                    {s.igstFormatted}
                                  </td>
                                ) : (
                                  <>
                                    <td className="px-1.5 py-0.5 text-right border-r border-slate-200">
                                      {s.sgstFormatted}
                                    </td>
                                    <td className="px-1.5 py-0.5 text-right border-r border-slate-200">
                                      {s.cgstFormatted}
                                    </td>
                                  </>
                                )}
                                <td className="px-1.5 py-0.5 text-right font-bold">
                                  {s.netFormatted}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      {options.showAmountInWords && (
                        <div className="text-[10px] font-semibold border border-slate-300 bg-slate-50 px-2 py-1">
                          Amount in Words: {vm.totals.amountInWords}
                        </div>
                      )}
                    </div>

                    {/* Right: Totals Box */}
                    <div className="col-span-4 border border-slate-400 p-2 font-mono tabular-nums text-[10.5px] space-y-1 bg-slate-50">
                      <div className="flex justify-between">
                        <span>Gross Total:</span>
                        <span>{vm.totals.grossSubtotalFormatted}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Total Discount:</span>
                        <span>-{vm.totals.totalDiscountFormatted}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Taxable Value:</span>
                        <span>{vm.totals.netTaxableFormatted}</span>
                      </div>
                      {vm.isIgst ? (
                        <div className="flex justify-between">
                          <span>IGST Payable:</span>
                          <span>{vm.totals.totalIgstFormatted}</span>
                        </div>
                      ) : (
                        <>
                          <div className="flex justify-between">
                            <span>SGST Payable:</span>
                            <span>{vm.totals.totalSgstFormatted}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>CGST Payable:</span>
                            <span>{vm.totals.totalCgstFormatted}</span>
                          </div>
                        </>
                      )}
                      <div className="flex justify-between">
                        <span>Round Off:</span>
                        <span>{vm.totals.roundOffFormatted}</span>
                      </div>
                      <div className="flex justify-between text-sm font-black border-t-2 border-slate-800 pt-1 text-slate-900">
                        <span>PARTY TOTAL:</span>
                        <span>{vm.totals.netPayableFormatted}</span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-12 items-end border-t border-slate-300 pt-2 text-[9px] text-slate-600">
                    <div className="col-span-7">
                      <div className="font-bold text-slate-800 mb-0.5">Terms & Conditions:</div>
                      <div>{options.showTerms ? vm.pharmacy.termsAndConditions : ''}</div>
                      <div className="mt-1 font-mono">
                        Page {pageIdx + 1} of {pages.length}
                      </div>
                    </div>
                    <div className="col-span-2 flex justify-center">
                      {options.showUpiQr && qrDataUrl && (
                        <div className="text-center">
                          <img src={qrDataUrl} alt="UPI QR" className="w-14 h-14 mx-auto" />
                          <div className="text-[8px]">UPI Pay</div>
                        </div>
                      )}
                    </div>
                    <div className="col-span-3 text-right">
                      <div className="font-bold text-slate-800">
                        For {vm.pharmacy.name}
                      </div>
                      <div className="mt-7 border-t border-slate-400 pt-0.5 font-semibold">
                        Authorised Signatory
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
