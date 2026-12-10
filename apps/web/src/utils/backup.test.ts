import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db/dexie';
import { createDefaultSettings } from '../db/defaults';
import {
  buildFullBackupPayload,
  restoreFullBackupPayload,
  selectBackupsToPrune,
} from './backup';

describe('JSON Backup & Restore', () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
  });

  it('exports and restores all IndexedDB tables including settings and heldBills', async () => {
    const settings = createDefaultSettings();
    settings.profile.name = 'CarePlus Pharmacy';
    await db.settings.put(settings);
    await db.meta.put({ key: 'lastInvoiceSeq', value: '42' });
    await db.heldBills.put({
      id: 'hold-1',
      label: 'Walk-in',
      heldAt: '2026-12-10T10:00:00.000Z',
      payloadJson: '{"customerName":"Test Customer"}',
    });

    const payload = await buildFullBackupPayload();
    expect(payload.version).toBe(2);
    expect(payload.data.settings).toHaveLength(1);
    expect(payload.data.meta).toHaveLength(1);
    expect(payload.data.heldBills).toHaveLength(1);

    await db.settings.clear();
    await db.meta.clear();
    await db.heldBills.clear();

    await restoreFullBackupPayload(JSON.stringify(payload));
    const restoredSettings = await db.settings.get('default');
    const restoredMeta = await db.meta.get('lastInvoiceSeq');
    const restoredHeld = await db.heldBills.get('hold-1');

    expect(restoredSettings?.profile.name).toBe('CarePlus Pharmacy');
    expect(restoredMeta?.value).toBe('42');
    expect(restoredHeld?.label).toBe('Walk-in');
    expect(restoredHeld?.payloadJson).toBe('{"customerName":"Test Customer"}');
  });

  it('rejects invalid backup JSON structures', async () => {
    await expect(restoreFullBackupPayload('{"foo": 1}')).rejects.toThrow(
      /Invalid backup structure/i
    );
  });

  it('prunes only pre-update JSON snapshots beyond the keep limit', () => {
    const files = [
      'pre-update_2026-12-01T10-00-00-000Z_to-v1.0.2.json',
      'pre-update_2026-12-03T10-00-00-000Z_to-v1.0.3.json',
      'pre-update_2026-12-02T10-00-00-000Z_to-v1.0.2.json',
      'manual-backup.json',
    ];
    expect(selectBackupsToPrune(files, 2)).toEqual([
      'pre-update_2026-12-01T10-00-00-000Z_to-v1.0.2.json',
    ]);
  });
});
