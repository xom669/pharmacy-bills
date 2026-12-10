export interface StoredSyncEvent {
  seq: number;
  pharmacyId: string;
  counterId: string;
  idempotencyKey: string;
  entityType: string;
  entityId: string;
  payload: unknown;
  createdAt: string;
}

export interface ConflictEntry {
  id: string;
  pharmacyId: string;
  entityType: string;
  entityId: string;
  reason: string;
  localTimestamp: string;
  serverTimestamp: string;
  resolvedAt: string;
}

export interface PushEventInput {
  id: string;
  idempotencyKey: string;
  entityType: string;
  entityId: string;
  payload?: unknown;
  createdAt: string;
}

export interface SyncStore {
  readonly kind?: 'in-memory' | 'postgres';
  ensureTenant?(pharmacyId: string): Promise<void>;
  pushEvents(
    pharmacyId: string,
    counterId: string,
    events: PushEventInput[]
  ): Promise<{
    acceptedKeys: string[];
    conflicts: ConflictEntry[];
    latestCursor: number;
  }>;
  pullEvents(
    pharmacyId: string,
    cursor: number
  ): Promise<{
    events: StoredSyncEvent[];
    latestCursor: number;
  }>;
  exportTenantData(pharmacyId: string): Promise<{
    pharmacyId: string;
    latestCursor: number;
    events: StoredSyncEvent[];
    conflicts: ConflictEntry[];
  }>;
}

export class InMemorySyncStore implements SyncStore {
  readonly kind = 'in-memory' as const;
  private seq = 0;
  private events: StoredSyncEvent[] = [];
  private seenKeys = new Set<string>();
  private seenInvoices = new Set<string>();
  private entityUpdatedAt = new Map<string, string>();
  private conflicts: ConflictEntry[] = [];

  async pushEvents(
    pharmacyId: string,
    counterId: string,
    events: PushEventInput[]
  ) {
    const acceptedKeys: string[] = [];
    const newConflicts: ConflictEntry[] = [];

    for (const ev of events) {
      if (this.seenKeys.has(ev.idempotencyKey)) {
        acceptedKeys.push(ev.idempotencyKey);
        continue;
      }

      if (ev.entityType === 'INVOICE') {
        const inv = ev.payload as { invoiceNo?: string; counterId?: string };
        const invKey = `${pharmacyId}:${inv.counterId ?? counterId}:${inv.invoiceNo ?? ev.entityId}`;
        if (this.seenInvoices.has(invKey)) {
          newConflicts.push({
            id: crypto.randomUUID(),
            pharmacyId,
            entityType: ev.entityType,
            entityId: ev.entityId,
            reason: `Duplicate immutable invoice key (${invKey}) skipped`,
            localTimestamp: ev.createdAt,
            serverTimestamp: new Date().toISOString(),
            resolvedAt: new Date().toISOString(),
          });
          this.seenKeys.add(ev.idempotencyKey);
          acceptedKeys.push(ev.idempotencyKey);
          continue;
        }
        this.seenInvoices.add(invKey);
      }

      // LWW check for mutable master data
      if (ev.entityType === 'ITEM' || ev.entityType === 'CUSTOMER' || ev.entityType === 'SETTINGS') {
        const mapKey = `${pharmacyId}:${ev.entityType}:${ev.entityId}`;
        const prevTs = this.entityUpdatedAt.get(mapKey);
        const incomingTs =
          (ev.payload as { updatedAt?: string } | null)?.updatedAt ?? ev.createdAt;
        if (prevTs && incomingTs < prevTs) {
          const conflict: ConflictEntry = {
            id: crypto.randomUUID(),
            pharmacyId,
            entityType: ev.entityType,
            entityId: ev.entityId,
            reason: 'Older client master-data edit superseded by newer server record (LWW)',
            localTimestamp: incomingTs,
            serverTimestamp: prevTs,
            resolvedAt: new Date().toISOString(),
          };
          this.conflicts.push(conflict);
          newConflicts.push(conflict);
          this.seenKeys.add(ev.idempotencyKey);
          acceptedKeys.push(ev.idempotencyKey);
          continue;
        }
        this.entityUpdatedAt.set(mapKey, incomingTs);
      }

      this.seq += 1;
      this.seenKeys.add(ev.idempotencyKey);
      this.events.push({
        seq: this.seq,
        pharmacyId,
        counterId,
        idempotencyKey: ev.idempotencyKey,
        entityType: ev.entityType,
        entityId: ev.entityId,
        payload: ev.payload,
        createdAt: ev.createdAt,
      });
      acceptedKeys.push(ev.idempotencyKey);
    }

    return {
      acceptedKeys,
      conflicts: newConflicts,
      latestCursor: this.seq,
    };
  }

  async pullEvents(pharmacyId: string, cursor: number) {
    const filtered = this.events.filter(
      (e) => e.pharmacyId === pharmacyId && e.seq > cursor
    );
    const latestCursor = filtered.length > 0 ? filtered[filtered.length - 1]!.seq : cursor;
    return {
      events: filtered,
      latestCursor: Math.max(cursor, latestCursor, this.seq),
    };
  }

  async exportTenantData(pharmacyId: string) {
    return {
      pharmacyId,
      latestCursor: this.seq,
      events: this.events.filter((e) => e.pharmacyId === pharmacyId),
      conflicts: this.conflicts.filter((c) => c.pharmacyId === pharmacyId),
    };
  }
}
