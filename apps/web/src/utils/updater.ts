import { getAppVersion, isTauriDesktop } from './appVersion';
import { createPreUpdateBackup } from './backup';
import { usePosStore } from '../stores/usePosStore';

export { isTauriDesktop };

export type UpdatePhase =
  | 'IDLE'
  | 'CHECKING'
  | 'BACKING_UP'
  | 'BLOCKED_ACTIVE_BILL'
  | 'INSTALLING'
  | 'UP_TO_DATE'
  | 'UPDATE_INSTALLED'
  | 'BROWSER_MODE'
  | 'FAILED';

export interface UpdateStatus {
  phase: UpdatePhase;
  message: string;
  version?: string;
  backupPath?: string;
}

export async function checkForAppUpdates(
  onStatus?: (status: UpdateStatus) => void
): Promise<UpdateStatus> {
  if (!isTauriDesktop()) {
    const res: UpdateStatus = {
      phase: 'BROWSER_MODE',
      message: 'Running in browser/PWA mode. Service worker updates apply automatically on reload.',
    };
    onStatus?.(res);
    return res;
  }

  onStatus?.({
    phase: 'CHECKING',
    message: 'Checking for updates…',
  });

  try {
    const { check } = await import('@tauri-apps/plugin-updater');
    const { relaunch } = await import('@tauri-apps/plugin-process');
    const update = await check();
    if (!update) {
      const currentVersion = await getAppVersion();
      const res: UpdateStatus = {
        phase: 'UP_TO_DATE',
        version: currentVersion,
        message: `No update available. Pharmacy Bills v${currentVersion} is up to date.`,
      };
      onStatus?.(res);
      return res;
    }

    if (usePosStore.getState().lines.length > 0) {
      const blocked: UpdateStatus = {
        phase: 'BLOCKED_ACTIVE_BILL',
        version: update.version,
        message: `Update v${update.version} is available. Finish or hold the active POS bill before updating.`,
      };
      onStatus?.(blocked);
      return blocked;
    }

    onStatus?.({
      phase: 'BACKING_UP',
      version: update.version,
      message: `Update v${update.version} found. Saving automatic pre-update backup…`,
    });

    let backupInfo: { filename: string; relativePath: string };
    try {
      backupInfo = await createPreUpdateBackup(update.version);
    } catch (backupErr) {
      const reason = backupErr instanceof Error ? backupErr.message : 'Unable to write backup';
      const failedBackup: UpdateStatus = {
        phase: 'FAILED',
        version: update.version,
        message: `Automatic pre-update backup failed (${reason}). Update cancelled to protect your data.`,
      };
      onStatus?.(failedBackup);
      return failedBackup;
    }

    onStatus?.({
      phase: 'INSTALLING',
      version: update.version,
      backupPath: backupInfo.relativePath,
      message: `Backup saved (${backupInfo.relativePath}). Downloading v${update.version}…`,
    });

    let downloaded = 0;
    let contentLength = 0;
    await update.downloadAndInstall((event) => {
      if (event.event === 'Started') {
        contentLength = event.data.contentLength ?? 0;
        onStatus?.({
          phase: 'INSTALLING',
          version: update.version,
          backupPath: backupInfo.relativePath,
          message: `Backup saved. Downloading v${update.version}…`,
        });
      } else if (event.event === 'Progress') {
        downloaded += event.data.chunkLength;
        const pct = contentLength > 0 ? Math.min(100, Math.round((downloaded / contentLength) * 100)) : null;
        onStatus?.({
          phase: 'INSTALLING',
          version: update.version,
          backupPath: backupInfo.relativePath,
          message:
            pct !== null
              ? `Downloading v${update.version} (${pct}%)…`
              : `Downloading v${update.version}…`,
        });
      } else if (event.event === 'Finished') {
        onStatus?.({
          phase: 'INSTALLING',
          version: update.version,
          backupPath: backupInfo.relativePath,
          message: `Installing v${update.version} and restarting…`,
        });
      }
    });

    const installed: UpdateStatus = {
      phase: 'UPDATE_INSTALLED',
      version: update.version,
      backupPath: backupInfo.relativePath,
      message: `Updated to v${update.version} (backup: ${backupInfo.relativePath}). Relaunching…`,
    };
    onStatus?.(installed);
    await relaunch();
    return installed;
  } catch (err) {
    const res: UpdateStatus = {
      phase: 'FAILED',
      message:
        err instanceof Error
          ? `Update check failed: ${err.message}`
          : 'Update check failed: unable to reach update server.',
    };
    onStatus?.(res);
    return res;
  }
}
