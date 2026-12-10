import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mockCheck = vi.fn();
const mockRelaunch = vi.fn();
const mockCreatePreUpdateBackup = vi.fn();
const mockGetAppVersion = vi.fn();

vi.mock('@tauri-apps/plugin-updater', () => ({
  check: mockCheck,
}));

vi.mock('@tauri-apps/plugin-process', () => ({
  relaunch: mockRelaunch,
}));

vi.mock('./backup', () => ({
  createPreUpdateBackup: mockCreatePreUpdateBackup,
}));

vi.mock('./appVersion', () => ({
  isTauriDesktop: () => true,
  getAppVersion: mockGetAppVersion,
}));

describe('checkForAppUpdates safety guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetAppVersion.mockResolvedValue('1.0.3');
    mockRelaunch.mockResolvedValue(undefined);
  });

  afterEach(async () => {
    const { usePosStore } = await import('../stores/usePosStore');
    usePosStore.getState().resetDraft();
  });

  it('blocks update installation while an active POS bill has items', async () => {
    const { usePosStore } = await import('../stores/usePosStore');
    usePosStore.getState().addCustomChargeLine('Consultation', 5000, 0);

    const downloadAndInstall = vi.fn();
    mockCheck.mockResolvedValue({ version: '1.0.3', downloadAndInstall });

    const { checkForAppUpdates } = await import('./updater');
    const result = await checkForAppUpdates();

    expect(result.phase).toBe('BLOCKED_ACTIVE_BILL');
    expect(mockCreatePreUpdateBackup).not.toHaveBeenCalled();
    expect(downloadAndInstall).not.toHaveBeenCalled();
  });

  it('cancels the update when automatic pre-update backup fails', async () => {
    const downloadAndInstall = vi.fn();
    mockCheck.mockResolvedValue({ version: '1.0.3', downloadAndInstall });
    mockCreatePreUpdateBackup.mockRejectedValue(new Error('Disk full'));

    const { checkForAppUpdates } = await import('./updater');
    const result = await checkForAppUpdates();

    expect(result.phase).toBe('FAILED');
    expect(result.message).toMatch(/Update cancelled to protect your data/i);
    expect(downloadAndInstall).not.toHaveBeenCalled();
    expect(mockRelaunch).not.toHaveBeenCalled();
  });

  it('creates a pre-update backup before downloading and installing the update', async () => {
    const callOrder: string[] = [];
    mockCreatePreUpdateBackup.mockImplementation(async () => {
      callOrder.push('backup');
      return {
        filename: 'pre-update_test_to-v1.0.3.json',
        relativePath: 'Documents\\PharmacyBills\\backups\\pre-update_test_to-v1.0.3.json',
      };
    });

    const downloadAndInstall = vi.fn(async () => {
      callOrder.push('install');
    });
    mockCheck.mockResolvedValue({ version: '1.0.3', downloadAndInstall });

    const { checkForAppUpdates } = await import('./updater');
    const result = await checkForAppUpdates();

    expect(callOrder).toEqual(['backup', 'install']);
    expect(result.phase).toBe('UPDATE_INSTALLED');
    expect(mockRelaunch).toHaveBeenCalledTimes(1);
  });
});
