import { create } from 'zustand';

export type SyncStatus = 'SYNCED' | 'SYNCING' | 'OFFLINE' | 'ERROR';

interface SyncState {
  status: SyncStatus;
  pendingCount: number;
  lastSyncedAt: string | null;
  lastError: string | null;
  isInitialBootSync: boolean;
  setStatus: (status: SyncStatus, error?: string | null) => void;
  setPendingCount: (count: number) => void;
  setLastSyncedAt: (iso: string) => void;
  setInitialBootSync: (val: boolean) => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  status: typeof navigator !== 'undefined' && navigator.onLine ? 'SYNCED' : 'OFFLINE',
  pendingCount: 0,
  lastSyncedAt: null,
  lastError: null,
  isInitialBootSync: false,
  setStatus: (status, lastError = null) => set({ status, lastError }),
  setPendingCount: (pendingCount) => set({ pendingCount }),
  setLastSyncedAt: (lastSyncedAt) => set({ lastSyncedAt }),
  setInitialBootSync: (isInitialBootSync) => set({ isInitialBootSync }),
}));
