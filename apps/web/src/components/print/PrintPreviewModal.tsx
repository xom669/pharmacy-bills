import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileDown, Printer, X, ZoomIn } from 'lucide-react';
import {
  buildInvoiceViewModel,
  type InvoiceRecord,
  type PharmacySettings,
  type PrintFormat,
  type PrintFormatOptions,
} from '@medpulse/shared';
import { Button, ShortcutBadge } from '../ui';
import { ThermalReceipt } from './ThermalReceipt';
import { A5Invoice, paginateLines } from './A5Invoice';
import { A4Invoice } from './A4Invoice';
import { useQrDataUrl } from './useQrDataUrl';
import { printViaIsolatedIframe } from './printIframe';

interface PrintPreviewModalProps {
  open: boolean;
  invoice: InvoiceRecord | null;
  initialFormat: PrintFormat;
  isReprint?: boolean;
  settings: PharmacySettings;
  onUpdateFormatPrefs: (
    format: PrintFormat,
    options: PrintFormatOptions
  ) => Promise<void>;
  onClose: () => void;
}

type ZoomSetting = 'FIT' | 50 | 75 | 100 | 125;

export const PrintPreviewModal: React.FC<PrintPreviewModalProps> = ({
  open,
  invoice,
  initialFormat,
  isReprint = false,
  settings,
  onUpdateFormatPrefs,
  onClose,
}) => {
  const [format, setFormat] = useState<PrintFormat>(initialFormat);
  const [zoom, setZoom] = useState<ZoomSetting>('FIT');
  const [printing, setPrinting] = useState(false);
  const printTargetRef = useRef<HTMLDivElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setFormat(initialFormat);
      setTimeout(() => modalRef.current?.focus(), 0);
    }
  }, [open, initialFormat]);

  const options = settings.printers.formatOptions[format];

  const vm = useMemo(() => {
    if (!invoice) return null;
    return buildInvoiceViewModel(invoice, { ...options, isReprint });
  }, [invoice, options, isReprint]);

  const qrDataUrl = useQrDataUrl(vm?.upiUri, options.showUpiQr);

  const pageCount = useMemo(() => {
    if (!vm) return 1;
    if (format === 'THERMAL_80') return 1;
    if (format === 'A5_LANDSCAPE') return paginateLines(vm.lines, 9).length;
    return paginateLines(vm.lines, 22).length;
  }, [vm, format]);

  const handlePrint = async () => {
    if (!printTargetRef.current || !vm) return;
    const innerDoc = printTargetRef.current.querySelector('[data-print-doc]') as HTMLElement | null;
    if (!innerDoc) return;
    setPrinting(true);
    try {
      await printViaIsolatedIframe({
        element: innerDoc,
        format,
        invoiceNo: vm.invoiceNo,
        thermalWidthMm: settings.printers.thermalWidthMm,
        copies: options.copies,
      });
    } finally {
      setPrinting(false);
    }
  };

  // Keyboard bindings inside preview modal: 1/2/3 format switch, Enter print, Esc close
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (
        e.target instanceof HTMLElement &&
        (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')
      ) {
        return;
      }
      if (e.key === '1') {
        e.preventDefault();
        setFormat('THERMAL_80');
      } else if (e.key === '2') {
        e.preventDefault();
        setFormat('A5_LANDSCAPE');
      } else if (e.key === '3') {
        e.preventDefault();
        setFormat('A4_PORTRAIT');
      } else if (e.key === 'Enter') {
        e.preventDefault();
        void handlePrint();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, format, options, vm]);

  if (!open || !invoice || !vm) return null;

  const updateOpt = (patch: Partial<PrintFormatOptions>) => {
    void onUpdateFormatPrefs(format, { ...options, ...patch });
  };

  const scaleValue =
    zoom === 'FIT'
      ? format === 'A4_PORTRAIT'
        ? 0.85
        : format === 'A5_LANDSCAPE'
          ? 0.9
          : 1
      : zoom / 100;

  return (
    <div
      ref={modalRef}
      tabIndex={-1}
      className="fixed inset-0 z-[90] bg-slate-900/60 flex flex-col no-print outline-none"
      role="dialog"
      aria-modal="true"
      aria-label="Print Preview"
    >
      {/* Top Bar */}
      <div className="h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <Printer className="w-5 h-5 text-primary" />
          <div>
            <div className="text-sm font-bold text-on-surface">
              Print Preview — <span className="font-mono">{vm.invoiceNo}</span>
            </div>
            <div className="text-xs text-on-surface-variant">
              {vm.isDraft ? 'Draft Preview (Watermarked)' : 'Tax Invoice'} · Page 1 of {pageCount}
            </div>
          </div>
        </div>

        {/* Format Tabs (1 / 2 / 3) */}
        <div className="flex items-center gap-1 bg-surface-container-low p-1 rounded-lg border border-slate-200">
          {(
            [
              { id: 'THERMAL_80', label: '80 mm Thermal', key: '1' },
              { id: 'A5_LANDSCAPE', label: 'A5 Landscape', key: '2' },
              { id: 'A4_PORTRAIT', label: 'A4 Portrait', key: '3' },
            ] as Array<{ id: PrintFormat; label: string; key: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFormat(t.id)}
              className={`px-3 py-1.5 rounded text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                format === t.id
                  ? 'bg-primary text-white'
                  : 'text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span>{t.label}</span>
              <ShortcutBadge
                keys={t.key}
                variant={format === t.id ? 'on-primary' : 'light'}
              />
            </button>
          ))}
        </div>

        {/* Zoom + Close */}
        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center gap-1 bg-surface-container-low border border-slate-200 rounded-lg px-2 py-1">
            <ZoomIn className="w-3.5 h-3.5 text-on-surface-variant" />
            {(['FIT', 50, 75, 100, 125] as ZoomSetting[]).map((z) => (
              <button
                key={String(z)}
                type="button"
                onClick={() => setZoom(z)}
                className={`px-2 py-0.5 rounded text-xs font-mono ${
                  zoom === z
                    ? 'bg-white text-primary font-bold shadow-sm'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {z === 'FIT' ? 'Fit' : `${z}%`}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 text-on-surface-variant"
            aria-label="Close print preview"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Body: Grey Paper Canvas + Options Side Panel */}
      <div className="flex-1 flex overflow-hidden">
        {/* Grey Paper Canvas */}
        <div className="flex-1 bg-slate-200 overflow-auto p-6 flex justify-center items-start">
          <div
            ref={printTargetRef}
            style={{
              transform: `scale(${scaleValue})`,
              transformOrigin: 'top center',
            }}
            className="shadow-xl transition-transform"
          >
            {format === 'THERMAL_80' && (
              <ThermalReceipt
                vm={vm}
                options={options}
                widthMm={settings.printers.thermalWidthMm}
                qrDataUrl={qrDataUrl}
              />
            )}
            {format === 'A5_LANDSCAPE' && (
              <A5Invoice vm={vm} options={options} qrDataUrl={qrDataUrl} />
            )}
            {format === 'A4_PORTRAIT' && (
              <A4Invoice vm={vm} options={options} qrDataUrl={qrDataUrl} />
            )}
          </div>
        </div>

        {/* Options Side Panel (persisted per format) */}
        <aside className="w-72 bg-white border-l border-slate-200 p-4 overflow-y-auto space-y-4 shrink-0">
          <div className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
            Print Options ({format.replace('_', ' ')})
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-on-surface-variant mb-1">
                Copies
              </label>
              <input
                type="number"
                min={1}
                max={5}
                value={options.copies}
                onChange={(e) =>
                  updateOpt({
                    copies: Math.max(1, Math.min(5, Number(e.target.value))),
                  })
                }
                className="w-full h-9 px-2 rounded border border-slate-300 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-on-surface-variant mb-1">
                Font Size
              </label>
              <select
                value={options.fontSize}
                onChange={(e) =>
                  updateOpt({ fontSize: e.target.value as PrintFormatOptions['fontSize'] })
                }
                className="w-full h-9 px-2 rounded border border-slate-300 text-xs font-semibold"
              >
                <option value="S">Small</option>
                <option value="M">Medium</option>
                <option value="L">Large</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-on-surface-variant mb-1">
              Copy Label
            </label>
            <select
              value={options.copyLabel}
              onChange={(e) =>
                updateOpt({
                  copyLabel: e.target.value as PrintFormatOptions['copyLabel'],
                })
              }
              className="w-full h-9 px-2 rounded border border-slate-300 text-xs"
            >
              <option value="NONE">None / Auto</option>
              <option value="ORIGINAL FOR RECIPIENT">Original for Recipient</option>
              <option value="DUPLICATE FOR TRANSPORTER">Duplicate</option>
              <option value="CUSTOMER COPY">Customer Copy</option>
            </select>
          </div>

          <div className="space-y-2 border-t border-slate-200 pt-3">
            <div className="text-xs font-semibold text-on-surface">Show / Hide Fields</div>
            {(
              [
                ['showLogo', 'Pharmacy Logo'],
                ['showBatch', 'Batch Number'],
                ['showExpiry', 'Expiry (MM/YY)'],
                ['showComposition', 'Salt Composition'],
                ['showHsn', 'HSN Code'],
                ['showGstSummary', 'GST Slab Summary'],
                ['showAmountInWords', 'Amount in Words'],
                ['showUpiQr', 'UPI Payment QR'],
                ['showTerms', 'Terms & Conditions'],
                ['showMarginGuides', 'Printable Margin Guides'],
              ] as Array<[keyof PrintFormatOptions, string]>
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between text-xs text-on-surface cursor-pointer"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(options[key])}
                  onChange={(e) => updateOpt({ [key]: e.target.checked })}
                  className="rounded border-slate-300 text-primary focus:ring-primary"
                />
              </label>
            ))}
          </div>
        </aside>
      </div>

      {/* Footer */}
      <div className="h-14 bg-white border-t border-slate-200 px-4 flex items-center justify-between shrink-0">
        <div className="text-xs text-on-surface-variant">
          Printer: <strong>{settings.printers.defaultPrinterNames[format]}</strong> ·{' '}
          {options.copies} cop{options.copies > 1 ? 'ies' : 'y'}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" shortcut="Esc" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="secondary"
            icon={<FileDown className="w-4 h-4" />}
            onClick={() => void handlePrint()}
            disabled={printing}
          >
            Save as PDF
          </Button>
          <Button
            variant="primary"
            shortcut="Enter"
            icon={<Printer className="w-4 h-4" />}
            onClick={() => void handlePrint()}
            disabled={printing}
          >
            {printing ? 'Preparing…' : 'Print'}
          </Button>
        </div>
      </div>
    </div>
  );
};
