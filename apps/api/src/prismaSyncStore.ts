import { Prisma, type PrismaClient } from '@prisma/client';
import type {
  ConflictEntry,
  PushEventInput,
  StoredSyncEvent,
  SyncStore,
} from './syncStore.js';

const LWW_ENTITY_TYPES = new Set(['ITEM', 'CUSTOMER', 'SETTINGS']);

export class PrismaSyncStore implements SyncStore {
  readonly kind = 'postgres' as const;

  constructor(private readonly prisma: PrismaClient) {}

  async ensureTenant(pharmacyId: string): Promise<void> {
    await this.prisma.pharmacy.upsert({
      where: { id: pharmacyId },
      update: {},
      create: {
        id: pharmacyId,
        name: pharmacyId,
        gstin: '',
        dlNo: '',
      },
    });
  }

  async pushEvents(
    pharmacyId: string,
    counterId: string,
    events: PushEventInput[]
  ): Promise<{
    acceptedKeys: string[];
    conflicts: ConflictEntry[];
    latestCursor: number;
  }> {
    return this.prisma.$transaction(async (tx) => {
      await tx.pharmacy.upsert({
        where: { id: pharmacyId },
        update: {},
        create: {
          id: pharmacyId,
          name: pharmacyId,
          gstin: '',
          dlNo: '',
        },
      });

      const acceptedKeys: string[] = [];
      const newConflicts: ConflictEntry[] = [];

      for (const ev of events) {
        const existingEvent = await tx.syncEvent.findUnique({
          where: {
            pharmacyId_idempotencyKey: {
              pharmacyId,
              idempotencyKey: ev.idempotencyKey,
            },
          },
        });
        if (existingEvent) {
          acceptedKeys.push(ev.idempotencyKey);
          continue;
        }

        if (ev.entityType === 'INVOICE') {
          const inv = (ev.payload ?? {}) as {
            id?: string;
            invoiceNo?: string;
            counterId?: string;
            status?: string;
            netPayablePaise?: number;
            createdAt?: string;
          };
          const invCounter = inv.counterId ?? counterId;
          const invNo = inv.invoiceNo ?? ev.entityId;

          const existingInvoice = await tx.invoice.findUnique({
            where: {
              pharmacyId_counterId_invoiceNo: {
                pharmacyId,
                counterId: invCounter,
                invoiceNo: invNo,
              },
            },
          });

          if (existingInvoice) {
            const nowIso = new Date().toISOString();
            const createdConflict = await tx.conflictLog.create({
              data: {
                pharmacyId,
                entityType: ev.entityType,
                entityId: ev.entityId,
                reason: `Duplicate immutable invoice key (${pharmacyId}:${invCounter}:${invNo}) skipped`,
                localTimestamp: ev.createdAt,
                serverTimestamp: nowIso,
              },
            });
            newConflicts.push({
              id: createdConflict.id,
              pharmacyId: createdConflict.pharmacyId,
              entityType: createdConflict.entityType,
              entityId: createdConflict.entityId,
              reason: createdConflict.reason,
              localTimestamp: createdConflict.localTimestamp,
              serverTimestamp: createdConflict.serverTimestamp,
              resolvedAt: createdConflict.resolvedAt.toISOString(),
            });
            acceptedKeys.push(ev.idempotencyKey);
            continue;
          }

          await tx.invoice.create({
            data: {
              id: inv.id ?? ev.entityId,
              pharmacyId,
              counterId: invCounter,
              invoiceNo: invNo,
              status: inv.status ?? 'FINALIZED',
              netPayablePaise:
                typeof inv.netPayablePaise === 'number' ? Math.round(inv.netPayablePaise) : 0,
              payloadJson: (ev.payload ?? {}) as Prisma.InputJsonValue,
              createdAt: new Date(inv.createdAt ?? ev.createdAt),
            },
          });
        }

        if (ev.entityType === 'STOCK_MOVEMENT') {
          const mov = (ev.payload ?? {}) as {
            id?: string;
            itemId?: string;
            batchId?: string;
            type?: string;
            qtyUnitsDelta?: number;
            unitCostPaise?: number;
            referenceType?: string;
            referenceId?: string;
            counterId?: string;
            createdAt?: string;
          };
          if (mov.itemId && mov.batchId) {
            await tx.stockMovement.upsert({
              where: { id: mov.id ?? ev.entityId },
              update: {},
              create: {
                id: mov.id ?? ev.entityId,
                pharmacyId,
                itemId: mov.itemId,
                batchId: mov.batchId,
                type: mov.type ?? 'ADJUSTMENT',
                qtyUnitsDelta:
                  typeof mov.qtyUnitsDelta === 'number' ? Math.trunc(mov.qtyUnitsDelta) : 0,
                unitCostPaise:
                  typeof mov.unitCostPaise === 'number' ? Math.round(mov.unitCostPaise) : 0,
                referenceType: mov.referenceType ?? 'SYNC',
                referenceId: mov.referenceId ?? ev.entityId,
                counterId: mov.counterId ?? counterId,
                createdAt: new Date(mov.createdAt ?? ev.createdAt),
              },
            });
          }
        }

        if (LWW_ENTITY_TYPES.has(ev.entityType)) {
          const incomingTs =
            (ev.payload as { updatedAt?: string } | null)?.updatedAt ?? ev.createdAt;
          const prev = await tx.entityVersion.findUnique({
            where: {
              pharmacyId_entityType_entityId: {
                pharmacyId,
                entityType: ev.entityType,
                entityId: ev.entityId,
              },
            },
          });
          if (prev && incomingTs < prev.updatedAt) {
            const createdConflict = await tx.conflictLog.create({
              data: {
                pharmacyId,
                entityType: ev.entityType,
                entityId: ev.entityId,
                reason: 'Older client master-data edit superseded by newer server record (LWW)',
                localTimestamp: incomingTs,
                serverTimestamp: prev.updatedAt,
              },
            });
            newConflicts.push({
              id: createdConflict.id,
              pharmacyId: createdConflict.pharmacyId,
              entityType: createdConflict.entityType,
              entityId: createdConflict.entityId,
              reason: createdConflict.reason,
              localTimestamp: createdConflict.localTimestamp,
              serverTimestamp: createdConflict.serverTimestamp,
              resolvedAt: createdConflict.resolvedAt.toISOString(),
            });
            acceptedKeys.push(ev.idempotencyKey);
            continue;
          }

          await tx.entityVersion.upsert({
            where: {
              pharmacyId_entityType_entityId: {
                pharmacyId,
                entityType: ev.entityType,
                entityId: ev.entityId,
              },
            },
            update: { updatedAt: incomingTs },
            create: {
              pharmacyId,
              entityType: ev.entityType,
              entityId: ev.entityId,
              updatedAt: incomingTs,
            },
          });

          if (ev.entityType === 'SETTINGS') {
            const settings = ev.payload as {
              profile?: { name?: string; gstin?: string; dlNo?: string };
            } | null;
            if (settings?.profile) {
              await tx.pharmacy.update({
                where: { id: pharmacyId },
                data: {
                  name: settings.profile.name ?? pharmacyId,
                  gstin: settings.profile.gstin ?? '',
                  dlNo: settings.profile.dlNo ?? '',
                },
              });
            }
          }
        }

        await tx.syncEvent.create({
          data: {
            pharmacyId,
            counterId,
            idempotencyKey: ev.idempotencyKey,
            entityType: ev.entityType,
            entityId: ev.entityId,
            payloadJson: (ev.payload ?? {}) as Prisma.InputJsonValue,
            createdAt: new Date(ev.createdAt),
          },
        });
        acceptedKeys.push(ev.idempotencyKey);
      }

      const maxRow = await tx.syncEvent.aggregate({
        where: { pharmacyId },
        _max: { seq: true },
      });

      return {
        acceptedKeys,
        conflicts: newConflicts,
        latestCursor: maxRow._max.seq ?? 0,
      };
    });
  }

  async pullEvents(
    pharmacyId: string,
    cursor: number
  ): Promise<{
    events: StoredSyncEvent[];
    latestCursor: number;
  }> {
    const rows = await this.prisma.syncEvent.findMany({
      where: {
        pharmacyId,
        seq: { gt: cursor },
      },
      orderBy: { seq: 'asc' },
    });

    const maxRow = await this.prisma.syncEvent.aggregate({
      where: { pharmacyId },
      _max: { seq: true },
    });

    const events: StoredSyncEvent[] = rows.map((r) => ({
      seq: r.seq,
      pharmacyId: r.pharmacyId,
      counterId: r.counterId,
      idempotencyKey: r.idempotencyKey,
      entityType: r.entityType,
      entityId: r.entityId,
      payload: r.payloadJson,
      createdAt: r.createdAt.toISOString(),
    }));

    const latestFromEvents = events.length > 0 ? events[events.length - 1]!.seq : cursor;
    return {
      events,
      latestCursor: Math.max(cursor, latestFromEvents, maxRow._max.seq ?? 0),
    };
  }

  async exportTenantData(pharmacyId: string): Promise<{
    pharmacyId: string;
    latestCursor: number;
    events: StoredSyncEvent[];
    conflicts: ConflictEntry[];
  }> {
    const [eventRows, conflictRows] = await Promise.all([
      this.prisma.syncEvent.findMany({
        where: { pharmacyId },
        orderBy: { seq: 'asc' },
      }),
      this.prisma.conflictLog.findMany({
        where: { pharmacyId },
        orderBy: { resolvedAt: 'asc' },
      }),
    ]);

    const events: StoredSyncEvent[] = eventRows.map((r) => ({
      seq: r.seq,
      pharmacyId: r.pharmacyId,
      counterId: r.counterId,
      idempotencyKey: r.idempotencyKey,
      entityType: r.entityType,
      entityId: r.entityId,
      payload: r.payloadJson,
      createdAt: r.createdAt.toISOString(),
    }));

    const conflicts: ConflictEntry[] = conflictRows.map((c) => ({
      id: c.id,
      pharmacyId: c.pharmacyId,
      entityType: c.entityType,
      entityId: c.entityId,
      reason: c.reason,
      localTimestamp: c.localTimestamp,
      serverTimestamp: c.serverTimestamp,
      resolvedAt: c.resolvedAt.toISOString(),
    }));

    return {
      pharmacyId,
      latestCursor: events.length > 0 ? events[events.length - 1]!.seq : 0,
      events,
      conflicts,
    };
  }
}
