import { useEffect, useState } from 'react';

export function isTauriDesktop(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

const FALLBACK_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0';

/**
 * Resolves the running app version from Tauri's runtime app API on desktop,
 * falling back to the version embedded from tauri.conf.json in browser/PWA mode.
 */
export async function getAppVersion(): Promise<string> {
  if (!isTauriDesktop()) {
    return FALLBACK_VERSION;
  }
  try {
    const { getVersion } = await import('@tauri-apps/api/app');
    return await getVersion();
  } catch {
    return FALLBACK_VERSION;
  }
}

export function useAppVersion(): string {
  const [version, setVersion] = useState<string>(() =>
    isTauriDesktop() ? '…' : FALLBACK_VERSION
  );

  useEffect(() => {
    let active = true;
    void getAppVersion().then((v) => {
      if (active) setVersion(v);
    });
    return () => {
      active = false;
    };
  }, []);

  return version;
}
