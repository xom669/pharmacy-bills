import type { BatchRecord, StockMovement } from '@medpulse/shared';

export type ExpiryStatus = 'EXPIRED' | 'NEAR_EXPIRY' | 'OK';

export function daysUntilDate(isoDate: string, now = new Date()): number {
  const target = new Date(isoDate + 'T23:59:59');
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target.getTime() - todayStart.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function getBatchExpiryStatus(
  expiryDate: string,
  nearExpiryDays = 90,
  now = new Date()
): { status: ExpiryStatus; daysLeft: number } {
  const daysLeft = daysUntilDate(expiryDate, now);
  if (daysLeft < 0) {
    return { status: 'EXPIRED', daysLeft };
  }
  if (daysLeft <= nearExpiryDays) {
    return { status: 'NEAR_EXPIRY', daysLeft };
  }
  return { status: 'OK', daysLeft };
}

export function computeBatchStockMap(movements: StockMovement[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const m of movements) {
    map.set(m.batchId, (map.get(m.batchId) ?? 0) + m.qtyUnitsDelta);
  }
  return map;
}

export function computeItemStockMap(movements: StockMovement[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const m of movements) {
    map.set(m.itemId, (map.get(m.itemId) ?? 0) + m.qtyUnitsDelta);
  }
  return map;
}

export interface BatchWithStock extends BatchRecord {
  qtyOnHandBaseUnits: number;
  expiryStatus: ExpiryStatus;
  daysLeft: number;
}

/**
 * Selects batches in FEFO order (earliest non-expired expiry first),
 * putting in-stock non-expired batches ahead of empty/expired batches.
 */
export function sortBatchesFEFO(
  batches: BatchRecord[],
  stockMap: Map<string, number>,
  nearExpiryDays = 90,
  now = new Date()
): BatchWithStock[] {
  const enriched: BatchWithStock[] = batches.map((b) => {
    const qtyOnHandBaseUnits = stockMap.get(b.id) ?? 0;
    const { status, daysLeft } = getBatchExpiryStatus(b.expiryDate, nearExpiryDays, now);
    return {
      ...b,
      qtyOnHandBaseUnits,
      expiryStatus: status,
      daysLeft,
    };
  });

  return enriched.sort((a, b) => {
    const aUsable = a.expiryStatus !== 'EXPIRED' && a.qtyOnHandBaseUnits > 0 ? 0 : 1;
    const bUsable = b.expiryStatus !== 'EXPIRED' && b.qtyOnHandBaseUnits > 0 ? 0 : 1;
    if (aUsable !== bUsable) return aUsable - bUsable;
    return (
      a.expiryDate.localeCompare(b.expiryDate) ||
      a.purchaseDate.localeCompare(b.purchaseDate) ||
      a.batchNo.localeCompare(b.batchNo) ||
      a.id.localeCompare(b.id)
    );
  });
}

export function selectDefaultFefoBatch(
  batches: BatchRecord[],
  stockMap: Map<string, number>,
  nearExpiryDays = 90,
  now = new Date()
): BatchWithStock | undefined {
  const sorted = sortBatchesFEFO(batches, stockMap, nearExpiryDays, now);
  return sorted.find((b) => b.expiryStatus !== 'EXPIRED' && b.qtyOnHandBaseUnits > 0);
}

export function splitUnitsToPacksAndLoose(
  baseUnits: number,
  packSize: number
): { packs: number; loose: number } {
  const safePack = Math.max(1, Math.round(packSize));
  const safeUnits = Math.max(0, Math.round(baseUnits));
  return {
    packs: Math.floor(safeUnits / safePack),
    loose: safeUnits % safePack,
  };
}

export function formatStockUnitsBreakdown(
  baseUnits: number,
  packSize: number,
  packUnitLabel = 'Strip',
  looseUnitLabel = 'Tab'
): string {
  const safePack = Math.max(1, Math.round(packSize));
  const safeUnits = Math.round(baseUnits);
  if (safePack <= 1) {
    return `${safeUnits} ${looseUnitLabel}${Math.abs(safeUnits) === 1 ? '' : 's'}`;
  }
  const absUnits = Math.abs(safeUnits);
  const packs = Math.floor(absUnits / safePack);
  const loose = absUnits % safePack;
  const packWord = `${packUnitLabel}${packs === 1 ? '' : 's'}`;
  const looseWord = `${looseUnitLabel}${loose === 1 ? '' : 's'}`;
  if (packs > 0 && loose > 0) return `${packs} ${packWord} + ${loose} ${looseWord}`;
  if (packs > 0) return `${packs} ${packWord}`;
  return `${loose} ${looseWord}`;
}
