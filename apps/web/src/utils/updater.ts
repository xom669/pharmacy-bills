import { getAppVersion, isTauriDesktop } from './appVersion';

export { isTauriDesktop };

export type UpdatePhase =
  | 'IDLE'
  | 'CHECKING'
  | 'INSTALLING'
  | 'UP_TO_DATE'
  | 'UPDATE_INSTALLED'
  | 'BROWSER_MODE'
  | 'FAILED';

export interface UpdateStatus {
  phase: UpdatePhase;
  message: string;
  version?: string;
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

    onStatus?.({
      phase: 'INSTALLING',
      version: update.version,
      message: `Update v${update.version} found. Downloading and installing…`,
    });

    let downloaded = 0;
    let contentLength = 0;
    await update.downloadAndInstall((event) => {
      if (event.event === 'Started') {
        contentLength = event.data.contentLength ?? 0;
        onStatus?.({
          phase: 'INSTALLING',
          version: update.version,
          message: `Downloading v${update.version}…`,
        });
      } else if (event.event === 'Progress') {
        downloaded += event.data.chunkLength;
        const pct = contentLength > 0 ? Math.min(100, Math.round((downloaded / contentLength) * 100)) : null;
        onStatus?.({
          phase: 'INSTALLING',
          version: update.version,
          message:
            pct !== null
              ? `Downloading v${update.version} (${pct}%)…`
              : `Downloading v${update.version}…`,
        });
      } else if (event.event === 'Finished') {
        onStatus?.({
          phase: 'INSTALLING',
          version: update.version,
          message: `Installing v${update.version} and restarting…`,
        });
      }
    });

    const installed: UpdateStatus = {
      phase: 'UPDATE_INSTALLED',
      version: update.version,
      message: `Updated to v${update.version}. Relaunching…`,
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
