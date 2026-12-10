import React, { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BarChart3,
  Download,
  IndianRupee,
  PackageCheck,
  ReceiptIndianRupee,
  TrendingUp,
} from 'lucide-react';
import {
  formatInr,
  type DailyStockSnapshot,
  type PharmacySettings,
} from '@medpulse/shared';
import { db } from '../../db/dexie';
import { computeOpeningClosingStockForDate } from '../../db/repositories/posRepository';
import { computeBatchStockMap, sortBatchesFEFO } from '../../db/repositories/inventoryHelpers';
import { Button, DataGrid, SummaryCard, Tabs } from '../../components/ui';

type ReportTab = 'DAILY' | 'STOCK_DAY' | 'MONTHLY' | 'GST' | 'COMPLIANCE';

interface ReportsPageProps {
  settings: PharmacySettings;
}

export const ReportsPage: React.FC<ReportsPageProps> = ({ settings }) => {
  const [tab, setTab] = useState<ReportTab>('DAILY');
  const [fromDate, setFromDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return d.toISOString().slice(0, 10);
  });
  const [toDate, setToDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [stockDate, setStockDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [snapshot, setSnapshot] = useState<DailyStockSnapshot | null>(null);

  const invoices = useLiveQuery(() => db.invoices.toArray(), []) ?? [];
  const expenses = useLiveQuery(() => db.expenses.toArray(), []) ?? [];
  const ledger = useLiveQuery(() => db.customerLedger.toArray(), []) ?? [];
  const schedH = useLiveQuery(() => db.scheduleHRegister.toArray(), []) ?? [];
  const items = useLiveQuery(() => db.items.toArray(), []) ?? [];
  const batches = useLiveQuery(() => db.batches.toArray(), []) ?? [];
  const movements = useLiveQuery(() => db.stockMovements.toArray(), []) ?? [];

  useEffect(() => {
    computeOpeningClosingStockForDate(stockDate)
      .then(setSnapshot)
      .catch(() => {});
  }, [stockDate, movements.length]);

  const savedInvoices = useMemo(
    () => invoices.filter((i) => i.status === 'SAVED'),
    [invoices]
  );

  const todayStr = new Date().toISOString().slice(0, 10);

  const todayMetrics = useMemo(() => {
    const todayInvs = savedInvoices.filter((i) => i.createdAt.slice(0, 10) === todayStr);
    const sales = todayInvs.reduce((s, i) => s + i.netPayablePaise, 0);
    const profit = todayInvs.reduce((s, i) => s + i.grossProfitPaise, 0);
    const totalDues = ledger.reduce((s, l) => s + l.amountPaise, 0);

    const stockMap = computeBatchStockMap(movements);
    const nearExpCount = sortBatchesFEFO(
      batches,
      stockMap,
      settings.nearExpiryDays
    ).filter((b) => b.qtyOnHandBaseUnits > 0 && b.expiryStatus === 'NEAR_EXPIRY').length;

    return {
      sales,
      profit,
      bills: todayInvs.length,
      totalDues: Math.max(0, totalDues),
      nearExpCount,
    };
  }, [savedInvoices, todayStr, ledger, movements, batches, settings.nearExpiryDays]);

  // Daily Sales & Profit rows
  const dailyRows = useMemo(() => {
    const map = new Map<
      string,
      {
        date: string;
        bills: number;
        salesPaise: number;
        taxablePaise: number;
        cogsPaise: number;
        profitPaise: number;
      }
    >();

    for (const inv of savedInvoices) {
      const d = inv.createdAt.slice(0, 10);
      if (d < fromDate || d > toDate) continue;
      const cur = map.get(d) ?? {
        date: d,
        bills: 0,
        salesPaise: 0,
        taxablePaise: 0,
        cogsPaise: 0,
        profitPaise: 0,
      };
      cur.bills += 1;
      cur.salesPaise += inv.netPayablePaise;
      cur.taxablePaise += inv.netTaxablePaise;
      cur.cogsPaise += inv.totalCogsPaise;
      cur.profitPaise += inv.grossProfitPaise;
      map.set(d, cur);
    }

    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [savedInvoices, fromDate, toDate]);

  // Monthly Summary ("Monthly runtime" tab from owner notes)
  const monthlyRows = useMemo(() => {
    const map = new Map<
      string,
      {
        month: string;
        bills: number;
        salesPaise: number;
        gstPaise: number;
        grossProfitPaise: number;
        expensesPaise: number;
        netProfitPaise: number;
        creditAddedPaise: number;
      }
    >();

    for (const inv of savedInvoices) {
      const m = inv.createdAt.slice(0, 7);
      const cur = map.get(m) ?? {
        month: m,
        bills: 0,
        salesPaise: 0,
        gstPaise: 0,
        grossProfitPaise: 0,
        expensesPaise: 0,
        netProfitPaise: 0,
        creditAddedPaise: 0,
      };
      cur.bills += 1;
      cur.salesPaise += inv.netPayablePaise;
      cur.gstPaise += inv.totalTaxPaise;
      cur.grossProfitPaise += inv.grossProfitPaise;
      cur.creditAddedPaise += inv.paymentSplit.creditPaise;
      map.set(m, cur);
    }

    for (const exp of expenses) {
      const m = exp.date.slice(0, 7);
      const cur = map.get(m) ?? {
        month: m,
        bills: 0,
        salesPaise: 0,
        gstPaise: 0,
        grossProfitPaise: 0,
        expensesPaise: 0,
        netProfitPaise: 0,
        creditAddedPaise: 0,
      };
      cur.expensesPaise += exp.amountPaise;
      map.set(m, cur);
    }

    return Array.from(map.values())
      .map((r) => ({ ...r, netProfitPaise: r.grossProfitPaise - r.expensesPaise }))
      .sort((a, b) => b.month.localeCompare(a.month));
  }, [savedInvoices, expenses]);

  // GST Slab Filing Summary
  const gstRows = useMemo(() => {
    const map = new Map<
      number,
      {
        slabPct: number;
        taxablePaise: number;
        cgstPaise: number;
        sgstPaise: number;
        igstPaise: number;
        totalTaxPaise: number;
      }
    >();

    for (const inv of savedInvoices) {
      const d = inv.createdAt.slice(0, 10);
      if (d < fromDate || d > toDate) continue;
      for (const s of inv.gstSlabs) {
        const cur = map.get(s.gstRatePercent) ?? {
          slabPct: s.gstRatePercent,
          taxablePaise: 0,
          cgstPaise: 0,
          sgstPaise: 0,
          igstPaise: 0,
          totalTaxPaise: 0,
        };
        cur.taxablePaise += s.taxablePaise;
        cur.cgstPaise += s.cgstPaise;
        cur.sgstPaise += s.sgstPaise;
        cur.igstPaise += s.igstPaise;
        cur.totalTaxPaise += s.totalTaxPaise;
        map.set(s.gstRatePercent, cur);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.slabPct - b.slabPct);
  }, [savedInvoices, fromDate, toDate]);

  // Top Selling Items
  const topItems = useMemo(() => {
    const map = new Map<string, { name: string; baseUnits: number; revenuePaise: number }>();
    for (const inv of savedInvoices) {
      for (const l of inv.lines) {
        if (l.isCustomCharge) continue;
        const cur = map.get(l.itemName) ?? { name: l.itemName, baseUnits: 0, revenuePaise: 0 };
        cur.baseUnits += l.baseUnitsDeducted;
        cur.revenuePaise += l.lineNetPaise;
        map.set(l.itemName, cur);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenuePaise - a.revenuePaise)
      .slice(0, 10);
  }, [savedInvoices]);

  const exportDailyCsv = () => {
    const header = 'Date,Bills,Sales_INR,Taxable_INR,COGS_INR,GrossProfit_INR\n';
    const body = dailyRows
      .map((r) =>
        [
          r.date,
          r.bills,
          (r.salesPaise / 100).toFixed(2),
          (r.taxablePaise / 100).toFixed(2),
          (r.cogsPaise / 100).toFixed(2),
          (r.profitPaise / 100).toFixed(2),
        ].join(',')
      )
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medpulse-daily-sales-${fromDate}-to-${toDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxDailySales = Math.max(1, ...dailyRows.map((r) => r.salesPaise));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-on-surface">Reports & Analytics</h1>
          <p className="text-xs text-on-surface-variant">
            Every figure reconciles to the paisa with saved invoices, batch PTR, and movements.
          </p>
        </div>
        <Button
          variant="secondary"
          icon={<Download className="w-4 h-4" />}
          onClick={exportDailyCsv}
        >
          Export Sales CSV
        </Button>
      </div>

      {/* Top KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <SummaryCard
          label="Today's Sales"
          value={formatInr(todayMetrics.sales)}
          tone="primary"
          icon={<IndianRupee className="w-4 h-4" />}
        />
        <SummaryCard
          label="Today's Gross Profit"
          value={formatInr(todayMetrics.profit)}
          tone="primary"
          icon={<TrendingUp className="w-4 h-4" />}
        />
        <SummaryCard
          label="Bills Today"
          value={String(todayMetrics.bills)}
          icon={<BarChart3 className="w-4 h-4" />}
        />
        <SummaryCard
          label="Outstanding Dues"
          value={formatInr(todayMetrics.totalDues)}
          tone={todayMetrics.totalDues > 0 ? 'crimson' : 'default'}
          icon={<ReceiptIndianRupee className="w-4 h-4" />}
        />
        <SummaryCard
          label="Near-Expiry Batches"
          value={String(todayMetrics.nearExpCount)}
          tone={todayMetrics.nearExpCount > 0 ? 'amber' : 'default'}
          icon={<PackageCheck className="w-4 h-4" />}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          activeId={tab}
          onChange={setTab}
          items={[
            { id: 'DAILY', label: 'Daily Sales & Profit' },
            { id: 'STOCK_DAY', label: 'Opening / Closing Stock' },
            { id: 'MONTHLY', label: 'Monthly Summary' },
            { id: 'GST', label: 'GST Filing' },
            { id: 'COMPLIANCE', label: 'Schedule-H & Top Items' },
          ]}
        />

        {(tab === 'DAILY' || tab === 'GST') && (
          <div className="flex items-center gap-2 text-xs">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="h-9 px-2 rounded border border-slate-300 bg-white font-mono"
            />
            <span>to</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="h-9 px-2 rounded border border-slate-300 bg-white font-mono"
            />
          </div>
        )}
      </div>

      {tab === 'DAILY' && (
        <div className="space-y-3">
          {dailyRows.length > 0 && (
            <div className="elevation-1 rounded-xl p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-on-surface-variant mb-3">
                Daily Sales Trend (Flat Clinical Bar Chart)
              </div>
              <div className="flex items-end gap-2 h-36 border-b border-slate-200 pb-1">
                {dailyRows
                  .slice(0, 14)
                  .reverse()
                  .map((r) => {
                    const pct = Math.max(6, Math.round((r.salesPaise / maxDailySales) * 100));
                    return (
                      <div key={r.date} className="flex-1 flex flex-col items-center gap-1">
                        <div
                          title={`${r.date}: ${formatInr(r.salesPaise)}`}
                          style={{ height: `${pct}%` }}
                          className="w-full max-w-[32px] bg-primary rounded-t"
                        />
                        <span className="text-[10px] font-mono text-on-surface-variant">
                          {r.date.slice(5)}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          <DataGrid
            rows={dailyRows}
            getRowKey={(r) => r.date}
            emptyMessage="No saved invoices in this date range."
            columns={[
              {
                key: 'date',
                header: 'Date',
                render: (r) => <span className="font-mono text-xs">{r.date}</span>,
              },
              {
                key: 'bills',
                header: 'Bills',
                align: 'center',
                render: (r) => <span className="font-mono text-xs">{r.bills}</span>,
              },
              {
                key: 'sales',
                header: 'Total Sales',
                align: 'right',
                render: (r) => (
                  <span className="font-mono font-bold tabular-nums">
                    {formatInr(r.salesPaise)}
                  </span>
                ),
              },
              {
                key: 'taxable',
                header: 'Net Taxable',
                align: 'right',
                render: (r) => (
                  <span className="font-mono text-xs tabular-nums">
                    {formatInr(r.taxablePaise)}
                  </span>
                ),
              },
              {
                key: 'cogs',
                header: 'COGS (PTR)',
                align: 'right',
                render: (r) => (
                  <span className="font-mono text-xs tabular-nums">
                    {formatInr(r.cogsPaise)}
                  </span>
                ),
              },
              {
                key: 'profit',
                header: 'Gross Profit',
                align: 'right',
                render: (r) => (
                  <span className="font-mono font-bold text-primary tabular-nums">
                    {formatInr(r.profitPaise)}
                  </span>
                ),
              },
            ]}
          />
        </div>
      )}

      {tab === 'STOCK_DAY' && (
        <div className="elevation-1 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-on-surface">
                Opening & Closing Stock Snapshot
              </h2>
              <p className="text-xs text-on-surface-variant">
                Computed directly from append-only stock movements as of selected date.
              </p>
            </div>
            <input
              type="date"
              value={stockDate}
              onChange={(e) => setStockDate(e.target.value)}
              className="h-10 px-3 rounded border border-slate-300 bg-white font-mono text-sm"
            />
          </div>

          {snapshot && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-lg border border-slate-200 bg-surface-container-low/60 space-y-2">
                <div className="text-xs font-bold uppercase text-on-surface-variant">
                  Opening Stock ({snapshot.date} 00:00)
                </div>
                <div className="text-2xl font-mono font-bold text-on-surface">
                  {snapshot.openingQtyBaseUnits.toLocaleString('en-IN')} base units
                </div>
                <div className="text-xs font-mono text-on-surface-variant">
                  PTR Value: <strong>{formatInr(snapshot.openingValuePtrPaise)}</strong> · MRP Value:{' '}
                  <strong>{formatInr(snapshot.openingValueMrpPaise)}</strong>
                </div>
              </div>

              <div className="p-4 rounded-lg border border-primary/30 bg-[#F0FDFA] space-y-2">
                <div className="text-xs font-bold uppercase text-primary">
                  Closing Stock ({snapshot.date} 23:59)
                </div>
                <div className="text-2xl font-mono font-bold text-primary">
                  {snapshot.closingQtyBaseUnits.toLocaleString('en-IN')} base units
                </div>
                <div className="text-xs font-mono text-on-surface-variant">
                  PTR Value: <strong>{formatInr(snapshot.closingValuePtrPaise)}</strong> · MRP Value:{' '}
                  <strong>{formatInr(snapshot.closingValueMrpPaise)}</strong>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'MONTHLY' && (
        <DataGrid
          rows={monthlyRows}
          getRowKey={(r) => r.month}
          emptyMessage="No monthly data recorded yet."
          columns={[
            {
              key: 'month',
              header: 'Month',
              render: (r) => <span className="font-mono font-bold">{r.month}</span>,
            },
            {
              key: 'bills',
              header: 'Bills',
              align: 'center',
              render: (r) => <span className="font-mono text-xs">{r.bills}</span>,
            },
            {
              key: 'sales',
              header: 'Total Sales',
              align: 'right',
              render: (r) => (
                <span className="font-mono font-semibold tabular-nums">
                  {formatInr(r.salesPaise)}
                </span>
              ),
            },
            {
              key: 'gst',
              header: 'GST Collected',
              align: 'right',
              render: (r) => (
                <span className="font-mono text-xs tabular-nums">{formatInr(r.gstPaise)}</span>
              ),
            },
            {
              key: 'gp',
              header: 'Gross Profit',
              align: 'right',
              render: (r) => (
                <span className="font-mono text-xs tabular-nums">
                  {formatInr(r.grossProfitPaise)}
                </span>
              ),
            },
            {
              key: 'exp',
              header: 'Expenses',
              align: 'right',
              render: (r) => (
                <span className="font-mono text-xs text-status-crimson-text tabular-nums">
                  -{formatInr(r.expensesPaise)}
                </span>
              ),
            },
            {
              key: 'net',
              header: 'Net Profit',
              align: 'right',
              render: (r) => (
                <span className="font-mono font-bold text-primary tabular-nums">
                  {formatInr(r.netProfitPaise)}
                </span>
              ),
            },
            {
              key: 'dues',
              header: 'Credit Billed',
              align: 'right',
              render: (r) => (
                <span className="font-mono text-xs tabular-nums">
                  {formatInr(r.creditAddedPaise)}
                </span>
              ),
            },
          ]}
        />
      )}

      {tab === 'GST' && (
        <DataGrid
          rows={gstRows}
          getRowKey={(r) => String(r.slabPct)}
          emptyMessage="No GST transactions in selected range."
          columns={[
            {
              key: 'slab',
              header: 'GST Slab',
              render: (r) => <span className="font-mono font-bold">{r.slabPct}%</span>,
            },
            {
              key: 'taxable',
              header: 'Taxable Value',
              align: 'right',
              render: (r) => (
                <span className="font-mono tabular-nums">{formatInr(r.taxablePaise)}</span>
              ),
            },
            {
              key: 'cgst',
              header: 'CGST',
              align: 'right',
              render: (r) => (
                <span className="font-mono tabular-nums">{formatInr(r.cgstPaise)}</span>
              ),
            },
            {
              key: 'sgst',
              header: 'SGST',
              align: 'right',
              render: (r) => (
                <span className="font-mono tabular-nums">{formatInr(r.sgstPaise)}</span>
              ),
            },
            {
              key: 'igst',
              header: 'IGST',
              align: 'right',
              render: (r) => (
                <span className="font-mono tabular-nums">{formatInr(r.igstPaise)}</span>
              ),
            },
            {
              key: 'total',
              header: 'Total Tax',
              align: 'right',
              render: (r) => (
                <span className="font-mono font-bold text-primary tabular-nums">
                  {formatInr(r.totalTaxPaise)}
                </span>
              ),
            },
          ]}
        />
      )}

      {tab === 'COMPLIANCE' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          <div className="space-y-2">
            <h3 className="text-sm font-bold text-on-surface">
              Schedule-H / H1 / Narcotic Dispensing Register ({schedH.length})
            </h3>
            <DataGrid
              rows={schedH}
              getRowKey={(r) => r.id}
              emptyMessage="No Schedule-H dispensings logged yet."
              columns={[
                {
                  key: 'inv',
                  header: 'Invoice & Date',
                  render: (r) => (
                    <div>
                      <div className="font-mono text-xs font-bold">{r.invoiceNo}</div>
                      <div className="text-[11px] text-on-surface-variant">
                        {new Date(r.dispensedAt).toLocaleDateString('en-IN')}
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'pat',
                  header: 'Patient / Doctor',
                  render: (r) => (
                    <div className="text-xs">
                      <div className="font-semibold">{r.patientName}</div>
                      <div className="text-on-surface-variant">Dr: {r.doctorName}</div>
                    </div>
                  ),
                },
                {
                  key: 'med',
                  header: 'Medicine & Batch',
                  render: (r) => (
                    <div className="text-xs">
                      <div className="font-semibold">{r.itemName}</div>
                      <div className="font-mono text-on-surface-variant">
                        {r.batchNo} · {r.qtyDisplay}
                      </div>
                    </div>
                  ),
                },
              ]}
            />
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-bold text-on-surface">Top-Selling Medicines</h3>
            <DataGrid
              rows={topItems}
              getRowKey={(r) => r.name}
              emptyMessage="No sales recorded yet."
              columns={[
                {
                  key: 'name',
                  header: 'Medicine',
                  render: (r) => <span className="font-semibold text-xs">{r.name}</span>,
                },
                {
                  key: 'units',
                  header: 'Base Units',
                  align: 'right',
                  render: (r) => <span className="font-mono text-xs">{r.baseUnits}</span>,
                },
                {
                  key: 'rev',
                  header: 'Revenue',
                  align: 'right',
                  render: (r) => (
                    <span className="font-mono font-bold text-primary text-xs">
                      {formatInr(r.revenuePaise)}
                    </span>
                  ),
                },
              ]}
            />
          </div>
        </div>
      )}
    </div>
  );
};
