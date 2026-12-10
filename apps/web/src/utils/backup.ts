import { db } from '../db/dexie';
import { getAppVersion, isTauriDesktop } from './appVersion';

export interface FullBackupPayload {
  exportedAt: string;
  appVersion: string;
  version: number;
  data: {
    items: unknown[];
    batches: unknown[];
    stockMovements: unknown[];
    customers: unknown[];
    customerLedger: unknown[];
    invoices: unknown[];
    invoiceReturns: unknown[];
    heldBills: unknown[];
    scheduleHRegister: unknown[];
    expenses: unknown[];
    dailyStockSnapshots: unknown[];
    settings: unknown[];
    syncOutbox: unknown[];
    syncConflicts: unknown[];
    meta: unknown[];
    localStorage?: Record<string, string>;
  };
}

const EXPORTED_LOCAL_STORAGE_KEYS = [
  'medpulse_theme',
  'pharmacy_bills_author_socials',
  'pharmacy_bills_api_url',
] as const;

export async function buildFullBackupPayload(): Promise<FullBackupPayload> {
  const [
    appVersion,
    items,
    batches,
    stockMovements,
    customers,
    customerLedger,
    invoices,
    invoiceReturns,
    heldBills,
    scheduleHRegister,
    expenses,
    dailyStockSnapshots,
    settings,
    syncOutbox,
    syncConflicts,
    meta,
  ] = await Promise.all([
    getAppVersion(),
    db.items.toArray(),
    db.batches.toArray(),
    db.stockMovements.toArray(),
    db.customers.toArray(),
    db.customerLedger.toArray(),
    db.invoices.toArray(),
    db.invoiceReturns.toArray(),
    db.heldBills.toArray(),
    db.scheduleHRegister.toArray(),
    db.expenses.toArray(),
    db.dailyStockSnapshots.toArray(),
    db.settings.toArray(),
    db.syncOutbox.toArray(),
    db.syncConflicts.toArray(),
    db.meta.toArray(),
  ]);

  const localPrefs: Record<string, string> = {};
  if (typeof window !== 'undefined') {
    for (const key of EXPORTED_LOCAL_STORAGE_KEYS) {
      const val = window.localStorage.getItem(key);
      if (val !== null) localPrefs[key] = val;
    }
  }

  return {
    exportedAt: new Date().toISOString(),
    appVersion,
    version: 2,
    data: {
      items,
      batches,
      stockMovements,
      customers,
      customerLedger,
      invoices,
      invoiceReturns,
      heldBills,
      scheduleHRegister,
      expenses,
      dailyStockSnapshots,
      settings,
      syncOutbox,
      syncConflicts,
      meta,
      localStorage: localPrefs,
    },
  };
}

export async function restoreFullBackupPayload(rawJson: string): Promise<{
  itemCount: number;
  invoiceCount: number;
}> {
  const parsed = JSON.parse(rawJson) as Partial<FullBackupPayload>;
  if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.data !== 'object') {
    throw new Error('Invalid backup structure');
  }

  const d = parsed.data;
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
      db.heldBills,
      db.scheduleHRegister,
      db.expenses,
      db.dailyStockSnapshots,
      db.settings,
      db.syncOutbox,
      db.syncConflicts,
      db.meta,
    ],
    async () => {
      if (Array.isArray(d.items)) await db.items.bulkPut(d.items as never[]);
      if (Array.isArray(d.batches)) await db.batches.bulkPut(d.batches as never[]);
      if (Array.isArray(d.stockMovements))
        await db.stockMovements.bulkPut(d.stockMovements as never[]);
      if (Array.isArray(d.customers)) await db.customers.bulkPut(d.customers as never[]);
      if (Array.isArray(d.customerLedger))
        await db.customerLedger.bulkPut(d.customerLedger as never[]);
      if (Array.isArray(d.invoices)) await db.invoices.bulkPut(d.invoices as never[]);
      if (Array.isArray(d.invoiceReturns))
        await db.invoiceReturns.bulkPut(d.invoiceReturns as never[]);
      if (Array.isArray(d.heldBills)) await db.heldBills.bulkPut(d.heldBills as never[]);
      if (Array.isArray(d.scheduleHRegister))
        await db.scheduleHRegister.bulkPut(d.scheduleHRegister as never[]);
      if (Array.isArray(d.expenses)) await db.expenses.bulkPut(d.expenses as never[]);
      if (Array.isArray(d.dailyStockSnapshots))
        await db.dailyStockSnapshots.bulkPut(d.dailyStockSnapshots as never[]);
      if (Array.isArray(d.settings)) await db.settings.bulkPut(d.settings as never[]);
      if (Array.isArray(d.syncOutbox)) await db.syncOutbox.bulkPut(d.syncOutbox as never[]);
      if (Array.isArray(d.syncConflicts))
        await db.syncConflicts.bulkPut(d.syncConflicts as never[]);
      if (Array.isArray(d.meta)) await db.meta.bulkPut(d.meta as never[]);
    }
  );

  if (typeof window !== 'undefined' && d.localStorage && typeof d.localStorage === 'object') {
    for (const key of EXPORTED_LOCAL_STORAGE_KEYS) {
      const val = d.localStorage[key];
      if (typeof val === 'string') {
        window.localStorage.setItem(key, val);
      }
    }
  }

  return {
    itemCount: Array.isArray(d.items) ? d.items.length : 0,
    invoiceCount: Array.isArray(d.invoices) ? d.invoices.length : 0,
  };
}

export async function exportBackupToFile(): Promise<{ saved: boolean; path?: string }> {
  const payload = await buildFullBackupPayload();
  const json = JSON.stringify(payload, null, 2);
  const defaultName = `pharmacy-bills-backup-${new Date().toISOString().slice(0, 10)}.json`;

  if (isTauriDesktop()) {
    const { save } = await import('@tauri-apps/plugin-dialog');
    const { writeTextFile } = await import('@tauri-apps/plugin-fs');
    const chosenPath = await save({
      title: 'Export Pharmacy Bills Backup',
      defaultPath: defaultName,
      filters: [{ name: 'JSON Backup', extensions: ['json'] }],
    });
    if (!chosenPath) {
      return { saved: false };
    }
    await writeTextFile(chosenPath, json);
    return { saved: true, path: chosenPath };
  }

  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = defaultName;
  a.click();
  URL.revokeObjectURL(url);
  return { saved: true };
}

export async function importBackupViaTauriDialog(): Promise<{
  imported: boolean;
  itemCount?: number;
  invoiceCount?: number;
}> {
  const { open } = await import('@tauri-apps/plugin-dialog');
  const { readTextFile } = await import('@tauri-apps/plugin-fs');
  const chosenPath = await open({
    title: 'Import Pharmacy Bills Backup',
    multiple: false,
    directory: false,
    filters: [{ name: 'JSON Backup', extensions: ['json'] }],
  });
  if (!chosenPath || Array.isArray(chosenPath)) {
    return { imported: false };
  }
  const contents = await readTextFile(chosenPath);
  const summary = await restoreFullBackupPayload(contents);
  return { imported: true, ...summary };
}

export const PRE_UPDATE_BACKUP_DIR = 'PharmacyBills/backups';
export const MAX_PRE_UPDATE_BACKUPS = 10;

export function selectBackupsToPrune(filenames: string[], keep = MAX_PRE_UPDATE_BACKUPS): string[] {
  const preUpdateFiles = filenames
    .filter((name) => /^pre-update_.*\.json$/i.test(name))
    .sort((a, b) => b.localeCompare(a));
  return preUpdateFiles.slice(Math.max(0, keep));
}

export async function createPreUpdateBackup(targetVersion: string): Promise<{
  filename: string;
  relativePath: string;
}> {
  const payload = await buildFullBackupPayload();
  const json = JSON.stringify(payload, null, 2);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const safeVersion = targetVersion.replace(/[^0-9A-Za-z._-]/g, '_');
  const filename = `pre-update_${stamp}_to-v${safeVersion}.json`;
  const relativePath = `${PRE_UPDATE_BACKUP_DIR}/${filename}`;

  const { BaseDirectory, mkdir, readDir, remove, writeTextFile } = await import(
    '@tauri-apps/plugin-fs'
  );

  await mkdir(PRE_UPDATE_BACKUP_DIR, {
    baseDir: BaseDirectory.Document,
    recursive: true,
  });

  await writeTextFile(relativePath, json, {
    baseDir: BaseDirectory.Document,
  });

  // Best-effort pruning of older pre-update snapshots beyond MAX_PRE_UPDATE_BACKUPS
  try {
    const entries = await readDir(PRE_UPDATE_BACKUP_DIR, {
      baseDir: BaseDirectory.Document,
    });
    const toDelete = selectBackupsToPrune(
      entries.filter((e) => e.isFile && e.name).map((e) => e.name)
    );
    await Promise.all(
      toDelete.map((name) =>
        remove(`${PRE_UPDATE_BACKUP_DIR}/${name}`, {
          baseDir: BaseDirectory.Document,
        })
      )
    );
  } catch {
    // Non-fatal: the newly created pre-update backup is already safely written
  }

  return {
    filename,
    relativePath: `Documents\\PharmacyBills\\backups\\${filename}`,
  };
}
