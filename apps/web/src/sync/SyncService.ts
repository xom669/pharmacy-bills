import type {
  BatchRecord,
  Customer,
  CustomerLedgerEntry,
  ExpenseRecord,
  InvoiceRecord,
  InvoiceReturnRecord,
  ItemMaster,
  PharmacySettings,
  StockMovement,
  SyncConflictRecord,
} from '@medpulse/shared';
import { db } from '../db/dexie';
import { getSettings } from '../db/repositories/posRepository';
import { useSyncStore } from '../stores/useSyncStore';

export interface ISyncService {
  pullDelta(): Promise<void>;
  flushOutbox(): Promise<void>;
  syncNow(): Promise<void>;
}

export function getConfiguredApiBaseUrl(): string {
  if (typeof window !== 'undefined') {
    const custom = window.localStorage.getItem('pharmacy_bills_api_url')?.trim();
    if (custom) return custom.replace(/\/$/, '');
  }
  return (
    (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') || ''
  );
}

export function setConfiguredApiBaseUrl(url: string): void {
  if (typeof window === 'undefined') return;
  const clean = url.trim().replace(/\/$/, '');
  if (!clean) {
    window.localStorage.removeItem('pharmacy_bills_api_url');
  } else {
    window.localStorage.setItem('pharmacy_bills_api_url', clean);
  }
}

export class HttpSyncService implements ISyncService {
  private token: string | null = null;

  private async ensureToken(): Promise<string> {
    if (this.token) return this.token;
    const apiBase = getConfiguredApiBaseUrl();
    if (!apiBase) throw new Error('Sync API URL not configured');
    const settings = await getSettings();
    const res = await fetch(`${apiBase}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pharmacyId: settings.pharmacyId,
        userId: settings.activeUser.id,
        pin: '1111',
        role: settings.activeUser.role,
      }),
    });
    if (!res.ok) throw new Error(`Sync auth failed (${res.status})`);
    const data = (await res.json()) as { token: string };
    this.token = data.token;
    return this.token;
  }

  async refreshPendingCount(): Promise<number> {
    const count = await db.syncOutbox.count();
    useSyncStore.getState().setPendingCount(count);
    return count;
  }

  async flushOutbox(): Promise<void> {
    const store = useSyncStore.getState();
    const pendingCount = await this.refreshPendingCount();

    if (!getConfiguredApiBaseUrl() || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      store.setStatus('OFFLINE');
      return;
    }
    if (pendingCount === 0) {
      store.setStatus('SYNCED');
      return;
    }

    const nowIso = new Date().toISOString();
    const dueEvents = await db.syncOutbox
      .where('nextRetryAt')
      .belowOrEqual(nowIso)
      .toArray();
    if (dueEvents.length === 0) return;

    store.setStatus('SYNCING');
    try {
      const token = await this.ensureToken();
      const settings = await getSettings();
      const res = await fetch(`${getConfiguredApiBaseUrl()}/sync/push`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          counterId: settings.counterId,
          events: dueEvents.map((e) => ({
            id: e.id,
            idempotencyKey: e.idempotencyKey,
            entityType: e.entityType,
            entityId: e.entityId,
            payload: e.payload,
            createdAt: e.createdAt,
          })),
        }),
      });

      if (!res.ok) throw new Error(`Push failed (${res.status})`);
      const result = (await res.json()) as {
        acceptedKeys: string[];
        conflicts: Array<{
          id: string;
          entityType: string;
          entityId: string;
          reason: string;
          localTimestamp: string;
          serverTimestamp: string;
          resolvedAt: string;
        }>;
      };

      const acceptedSet = new Set(result.acceptedKeys);
      const toDelete = dueEvents
        .filter((e) => acceptedSet.has(e.idempotencyKey))
        .map((e) => e.id);

      await db.syncOutbox.bulkDelete(toDelete);

      if (result.conflicts.length > 0) {
        const records: SyncConflictRecord[] = result.conflicts.map((c) => ({
          id: c.id,
          entityType: c.entityType,
          entityId: c.entityId,
          reason: c.reason,
          localTimestamp: c.localTimestamp,
          serverTimestamp: c.serverTimestamp,
          resolvedAt: c.resolvedAt,
        }));
        await db.syncConflicts.bulkPut(records);
      }

      await this.refreshPendingCount();
      store.setStatus('SYNCED');
      store.setLastSyncedAt(new Date().toISOString());
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sync unreachable';
      // Exponential backoff on failed outbox items
      for (const item of dueEvents) {
        const nextAttempts = item.attempts + 1;
        const backoffMs = Math.min(300_000, 5_000 * Math.pow(2, nextAttempts - 1));
        await db.syncOutbox.update(item.id, {
          attempts: nextAttempts,
          lastError: msg,
          nextRetryAt: new Date(Date.now() + backoffMs).toISOString(),
        });
      }
      await this.refreshPendingCount();
      store.setStatus(navigator.onLine ? 'ERROR' : 'OFFLINE', msg);
    }
  }

  async pullDelta(): Promise<void> {
    const store = useSyncStore.getState();
    if (!getConfiguredApiBaseUrl() || (typeof navigator !== 'undefined' && !navigator.onLine)) {
      store.setStatus('OFFLINE');
      return;
    }

    try {
      const token = await this.ensureToken();
      const cursorRec = await db.meta.get('last_sync_cursor');
      const cursor = cursorRec ? Number(cursorRec.value) : 0;

      const res = await fetch(`${getConfiguredApiBaseUrl()}/sync/pull?cursor=${cursor}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(`Pull failed (${res.status})`);
      const data = (await res.json()) as {
        events: Array<{
          seq: number;
          entityType: string;
          entityId: string;
          payload: unknown;
        }>;
        latestCursor: number;
      };

      if (data.events.length > 0) {
        await db.transaction(
          'rw',
          [
            db.items,
            db.batches,
            db.stockMovements,
            db.customers,
            db.customerLedger,
            db.invoices,
            db.invoiceReturns,
            db.expenses,
            db.settings,
            db.meta,
          ],
          async () => {
            for (const ev of data.events) {
              if (ev.entityType === 'ITEM') await db.items.put(ev.payload as ItemMaster);
              if (ev.entityType === 'BATCH') await db.batches.put(ev.payload as BatchRecord);
              if (ev.entityType === 'STOCK_MOVEMENT')
                await db.stockMovements.put(ev.payload as StockMovement);
              if (ev.entityType === 'CUSTOMER') await db.customers.put(ev.payload as Customer);
              if (ev.entityType === 'CUSTOMER_LEDGER')
                await db.customerLedger.put(ev.payload as CustomerLedgerEntry);
              if (ev.entityType === 'INVOICE') await db.invoices.put(ev.payload as InvoiceRecord);
              if (ev.entityType === 'RETURN')
                await db.invoiceReturns.put(ev.payload as InvoiceReturnRecord);
              if (ev.entityType === 'EXPENSE') await db.expenses.put(ev.payload as ExpenseRecord);
              if (ev.entityType === 'SETTINGS')
                await db.settings.put(ev.payload as PharmacySettings);
            }
            await db.meta.put({ key: 'last_sync_cursor', value: String(data.latestCursor) });
          }
        );
      } else {
        await db.meta.put({ key: 'last_sync_cursor', value: String(data.latestCursor) });
      }

      store.setStatus('SYNCED');
      store.setLastSyncedAt(new Date().toISOString());
    } catch {
      // Keep local DB working seamlessly when sync server is offline/unconfigured
      await this.refreshPendingCount();
      if (!navigator.onLine) store.setStatus('OFFLINE');
    }
  }

  async syncNow(): Promise<void> {
    await this.flushOutbox();
    await this.pullDelta();
  }
}

export const syncService = new HttpSyncService();
