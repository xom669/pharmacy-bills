import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Keyboard,
  LogOut,
  Menu,
  RefreshCw,
  Search,
  UserCheck,
} from 'lucide-react';
import { BrandLogo, ShortcutBadge } from '../ui';
import { useSyncStore } from '../../stores/useSyncStore';
import type { PharmacySettings } from '@medpulse/shared';

interface TopBarProps {
  settings: PharmacySettings;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onFocusPosSearch: () => void;
  onSyncNow: () => void;
  onOpenHelp: () => void;
  onOpenMobileMenu: () => void;
  onLogout: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  settings,
  onFocusPosSearch,
  onSyncNow,
  onOpenHelp,
  onOpenMobileMenu,
  onLogout,
}) => {
  const [now, setNow] = useState(() => new Date());
  const { status, pendingCount, lastSyncedAt } = useSyncStore();

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const dateStr = now.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timeStr = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  const syncLabel = (() => {
    if (status === 'SYNCING') return 'Syncing…';
    if (status === 'OFFLINE') return `Offline – ${pendingCount} pending`;
    if (status === 'ERROR') return `Sync Error (${pendingCount} queued)`;
    if (!lastSyncedAt) return pendingCount > 0 ? `Local (${pendingCount} queued)` : 'Local Ready';
    const secAgo = Math.max(
      0,
      Math.floor((now.getTime() - new Date(lastSyncedAt).getTime()) / 1000)
    );
    if (secAgo < 60) return `Cloud Synced (${secAgo}s ago)`;
    const minAgo = Math.floor(secAgo / 60);
    return `Cloud Synced (${minAgo}m ago)`;
  })();

  const syncDotClass =
    status === 'SYNCED'
      ? 'bg-status-emerald'
      : status === 'SYNCING'
        ? 'bg-secondary animate-pulse'
        : status === 'OFFLINE'
          ? 'bg-status-amber'
          : 'bg-status-crimson';

  return (
    <header className="fixed top-0 left-0 lg:left-72 right-0 h-16 bg-surface-container-lowest border-b border-slate-200 z-40 px-3 lg:px-4 flex items-center justify-between gap-2 overflow-hidden no-print">
      <div className="flex items-center gap-2 flex-1 min-w-0 max-w-xs 2xl:max-w-md">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 rounded-lg border border-slate-200 text-on-surface shrink-0"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>

        <BrandLogo size={28} className="lg:hidden" />

        <button
          type="button"
          onClick={onFocusPosSearch}
          className="w-full min-w-0 h-9 px-2.5 rounded-lg bg-surface-container-low border border-slate-200 hover:border-primary/60 flex items-center justify-between gap-2 text-left transition-colors"
        >
          <span className="flex items-center gap-2 text-xs sm:text-sm text-on-surface-variant min-w-0">
            <Search className="w-4 h-4 text-primary shrink-0" />
            <span className="truncate">Search Medicine / Scan…</span>
          </span>
          <ShortcutBadge keys="F2" className="shrink-0" />
        </button>
      </div>

      <div className="flex items-center gap-1.5 lg:gap-2 shrink-0">
        <div className="hidden md:flex items-center gap-1.5 bg-surface-container-low border border-slate-200 px-2.5 py-1 rounded-full">
          <span className={`w-2 h-2 rounded-full shrink-0 ${syncDotClass}`} />
          <span className="text-[11px] font-medium text-on-surface whitespace-nowrap">
            {syncLabel}
          </span>
          <button
            type="button"
            onClick={onSyncNow}
            className="flex items-center gap-1 text-[11px] font-semibold text-primary hover:text-on-primary-fixed-variant ml-0.5"
            title="Sync Now"
          >
            <RefreshCw className={`w-3 h-3 ${status === 'SYNCING' ? 'animate-spin' : ''}`} />
            <span className="hidden xl:inline">Sync</span>
          </button>
        </div>

        <div className="hidden 2xl:flex items-center gap-1.5 text-xs font-mono tabular-nums text-on-surface-variant bg-surface-container-low border border-slate-200 px-2.5 py-1 rounded-lg">
          <Calendar className="w-3.5 h-3.5 text-primary" />
          <span className="whitespace-nowrap">
            {dateStr} | {timeStr}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenHelp}
          className="hidden sm:flex items-center gap-1.5 px-2 py-1.5 rounded-lg bg-surface-container-low hover:bg-surface-container border border-slate-200 transition-colors"
          title="Keyboard Shortcuts (Ctrl + ?)"
        >
          <Keyboard className="w-4 h-4 text-on-surface-variant" />
          <ShortcutBadge keys="Ctrl + ?" variant="dark" className="hidden xl:inline-flex" />
        </button>

        <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200">
          <div className="hidden xl:flex w-7 h-7 rounded-full bg-primary/10 text-primary items-center justify-center border border-primary/20 shrink-0">
            <UserCheck className="w-3.5 h-3.5" />
          </div>
          <div className="hidden sm:block leading-tight max-w-[125px] xl:max-w-[155px]">
            <div className="text-xs font-semibold text-on-surface truncate">
              {settings.activeUser.name}
            </div>
            <div className="text-[10px] font-mono text-on-surface-variant truncate">
              {settings.counterId} · {settings.activeUser.role}
            </div>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="p-1.5 rounded-lg border border-slate-200 bg-surface-container-low hover:bg-status-crimson-bg hover:text-status-crimson-text hover:border-red-200 text-on-surface-variant transition-colors shrink-0"
            title="Sign Out / Switch Operator"
            aria-label="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
