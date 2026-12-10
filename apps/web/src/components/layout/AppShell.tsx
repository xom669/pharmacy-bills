import React, { useState } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { HelpOverlay, ToastContainer } from '../ui';
import type { PharmacySettings } from '@medpulse/shared';

interface AppShellProps {
  settings: PharmacySettings;
  scheduleHCompliant: boolean;
  scheduleHPendingCount: number;
  helpOpen: boolean;
  onCloseHelp: () => void;
  onOpenHelp: () => void;
  onFocusPosSearch: () => void;
  onSyncNow: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  settings,
  scheduleHCompliant,
  scheduleHPendingCount,
  helpOpen,
  onCloseHelp,
  onOpenHelp,
  onFocusPosSearch,
  onSyncNow,
  onLogout,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <Sidebar
        settings={settings}
        scheduleHCompliant={scheduleHCompliant}
        scheduleHPendingCount={scheduleHPendingCount}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="lg:pl-72 flex flex-col min-h-screen">
        <TopBar
          settings={settings}
          searchQuery=""
          onSearchQueryChange={() => {}}
          onFocusPosSearch={onFocusPosSearch}
          onSyncNow={onSyncNow}
          onOpenHelp={onOpenHelp}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onLogout={onLogout}
        />

        <main className="flex-1 pt-20 px-3 pb-3 lg:pt-20 lg:px-4 lg:pb-4">{children}</main>
      </div>

      <HelpOverlay open={helpOpen} onClose={onCloseHelp} />
      <ToastContainer />
    </div>
  );
};
