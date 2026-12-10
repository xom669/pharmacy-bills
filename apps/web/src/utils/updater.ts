import { getAppVersion, isTauriDesktop } from './appVersion';

export { isTauriDesktop };

export interface UpdateCheckResult {
  status: 'UP_TO_DATE' | 'UPDATE_INSTALLED' | 'BROWSER_MODE' | 'UNAVAILABLE';
  message: string;
}

export async function checkForAppUpdates(): Promise<UpdateCheckResult> {
  if (!isTauriDesktop()) {
    return {
      status: 'BROWSER_MODE',
      message: 'Running in browser/PWA mode. Service worker updates apply automatically on reload.',
    };
  }

  try {
    const { check } = await import('@tauri-apps/plugin-updater');
    const { relaunch } = await import('@tauri-apps/plugin-process');
    const update = await check();
    if (!update) {
      const currentVersion = await getAppVersion();
      return {
        status: 'UP_TO_DATE',
        message: `Pharmacy Bills v${currentVersion} is up to date.`,
      };
    }

    await update.downloadAndInstall();
    await relaunch();
    return {
      status: 'UPDATE_INSTALLED',
      message: `Updated to v${update.version} and relaunching…`,
    };
  } catch (err) {
    return {
      status: 'UNAVAILABLE',
      message:
        err instanceof Error
          ? `Update check skipped (${err.message})`
          : 'Update server unreachable (offline).',
    };
  }
}
