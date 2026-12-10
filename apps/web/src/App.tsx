import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import type { InvoiceRecord, PrintFormat, PrintFormatOptions } from '@medpulse/shared';
import { db } from './db/dexie';
import { ensureDatabaseSeeded } from './db/seed';
import { createDefaultSettings } from './db/defaults';
import { updateSettings } from './db/repositories/posRepository';
import { syncService } from './sync/SyncService';
import { useGlobalShortcuts } from './shortcuts/useGlobalShortcuts';
import { useAuthStore } from './stores/useAuthStore';
import { usePosStore } from './stores/usePosStore';
import { useSyncStore } from './stores/useSyncStore';
import { AppShell } from './components/layout/AppShell';
import { ToastContainer } from './components/ui';
import { PrintPreviewModal } from './components/print/PrintPreviewModal';
import { LoginPage } from './features/auth/LoginPage';
import { PosPage } from './features/pos/PosPage';
import { StockPage } from './features/stock/StockPage';
import { DuesPage } from './features/dues/DuesPage';
import { ReportsPage } from './features/reports/ReportsPage';
import { ExpensesPage } from './features/expenses/ExpensesPage';
import { SettingsPage } from './features/settings/SettingsPage';

function AppRoutes() {
  const navigate = useNavigate();
  const location = useLocation();
  const [ready, setReady] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('medpulse_theme') === 'dark';
  });

  const [previewState, setPreviewState] = useState<{
    open: boolean;
    invoice: InvoiceRecord | null;
    format: PrintFormat;
    isReprint: boolean;
  }>({
    open: false,
    invoice: null,
    format: 'THERMAL_80',
    isReprint: false,
  });

  const posLines = usePosStore((s) => s.lines);
  const posDoctor = usePosStore((s) => s.doctorName);
  const posCustomer = usePosStore((s) => s.customerName);
  const setInitialBootSync = useSyncStore((s) => s.setInitialBootSync);
  const session = useAuthStore((s) => s.session);
  const logout = useAuthStore((s) => s.logout);

  const settings = useLiveQuery(() => db.settings.get('default'), []) ?? createDefaultSettings();

  // Bootstrap local DB + relative seed + startup sync
  useEffect(() => {
    let mounted = true;
    (async () => {
      const existingCount = await db.items.count();
      if (existingCount === 0) setInitialBootSync(true);
      await ensureDatabaseSeeded();
      if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
        void navigator.storage.persist().catch(() => {});
      }
      await syncService.refreshPendingCount();
      void syncService.pullDelta();
      if (mounted) {
        setInitialBootSync(false);
        setReady(true);
      }
    })();

    const interval = setInterval(() => {
      void syncService.syncNow();
    }, 60_000);

    const onOnline = () => void syncService.syncNow();
    const onOffline = () => useSyncStore.getState().setStatus('OFFLINE');
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      mounted = false;
      clearInterval(interval);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [setInitialBootSync]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('medpulse_theme', darkMode ? 'dark' : 'light');
    }
  }, [darkMode]);

  const handleOpenPrintPreview = useCallback(
    (
      invoice: InvoiceRecord,
      format: PrintFormat,
      options?: { isReprint?: boolean }
    ) => {
      setPreviewState({
        open: true,
        invoice,
        format,
        isReprint: Boolean(options?.isReprint),
      });
    },
    []
  );

  const handleFocusScan = useCallback(() => {
    if (location.pathname !== '/') {
      navigate('/');
      setTimeout(() => {
        window.dispatchEvent(new CustomEvent('medpulse:focus-scan'));
      }, 60);
    } else {
      window.dispatchEvent(new CustomEvent('medpulse:focus-scan'));
    }
  }, [location.pathname, navigate]);

  const dispatchPosAction = useCallback(
    (type: string, format?: PrintFormat) => {
      if (location.pathname !== '/') {
        navigate('/');
        setTimeout(() => {
          window.dispatchEvent(
            new CustomEvent('medpulse:pos-action', { detail: { type, format } })
          );
        }, 60);
      } else {
        window.dispatchEvent(
          new CustomEvent('medpulse:pos-action', { detail: { type, format } })
        );
      }
    },
    [location.pathname, navigate]
  );

  useGlobalShortcuts({
    enabled: Boolean(session) && location.pathname !== '/login',
    onNavigate: (path) => navigate(path),
    onFocusScan: handleFocusScan,
    onHoldRecall: () => dispatchPosAction('HOLD_RECALL'),
    onSaveThermal: () => dispatchPosAction('SAVE_AND_PRINT', 'THERMAL_80'),
    onSaveA4: () => dispatchPosAction('SAVE_AND_PRINT', 'A4_PORTRAIT'),
    onSaveA5: () => dispatchPosAction('SAVE_AND_PRINT', 'A5_LANDSCAPE'),
    onPrintPreview: () => dispatchPosAction('PRINT_PREVIEW'),
    onAddCustomCharge: () => dispatchPosAction('CUSTOM_CHARGE'),
    onDeleteSelectedRow: () => dispatchPosAction('DELETE_ROW'),
    onEscapeAction: () => {
      if (helpOpen) {
        setHelpOpen(false);
        return;
      }
      if (!previewState.open && location.pathname === '/') {
        dispatchPosAction('VOID_BILL');
      }
    },
    onToggleHelp: () => setHelpOpen((o) => !o),
  });

  // Compute live Schedule-H compliance state for sidebar indicator
  const scheduleHLines = posLines.filter((l) => l.schedule !== 'OTC');
  const scheduleHCompliant =
    scheduleHLines.length === 0 ||
    (posDoctor.trim().length > 0 &&
      posCustomer.trim().length > 0 &&
      posCustomer.trim().toLowerCase() !== 'walk-in customer');

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface">
        <div className="elevation-1 rounded-xl p-6 text-center space-y-2">
          <div className="text-lg font-bold text-primary">Pharmacy Bills</div>
          <div className="text-xs text-on-surface-variant">
            Initializing local database & syncing…
          </div>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <>
        <Routes>
          <Route
            path="/login"
            element={
              <LoginPage
                settings={settings}
                onSuccess={() => {
                  const from = (location.state as { from?: string } | null)?.from;
                  navigate(from && from !== '/login' ? from : '/', { replace: true });
                }}
              />
            }
          />
          <Route
            path="*"
            element={
              <Navigate
                to="/login"
                replace
                state={{ from: location.pathname }}
              />
            }
          />
        </Routes>
        <ToastContainer />
      </>
    );
  }

  if (location.pathname === '/login') {
    return <Navigate to="/" replace />;
  }

  return (
    <AppShell
      settings={settings}
      scheduleHCompliant={scheduleHCompliant}
      scheduleHPendingCount={scheduleHLines.length}
      helpOpen={helpOpen}
      onCloseHelp={() => setHelpOpen(false)}
      onOpenHelp={() => setHelpOpen(true)}
      onFocusPosSearch={handleFocusScan}
      onSyncNow={() => void syncService.syncNow()}
      onLogout={() => {
        logout();
        navigate('/login', { replace: true });
      }}
    >
      <Routes>
        <Route
          path="/"
          element={
            <PosPage
              settings={settings}
              onOpenPrintPreview={handleOpenPrintPreview}
              onAfterSaveSync={() => void syncService.flushOutbox()}
            />
          }
        />
        <Route path="/stock" element={<StockPage settings={settings} />} />
        <Route
          path="/dues"
          element={
            <DuesPage
              settings={settings}
              onPrintReceipt={(inv, fmt) => handleOpenPrintPreview(inv, fmt)}
              onAfterSync={() => void syncService.flushOutbox()}
            />
          }
        />
        <Route path="/reports" element={<ReportsPage settings={settings} />} />
        <Route
          path="/expenses"
          element={
            <ExpensesPage
              settings={settings}
              onAfterSync={() => void syncService.flushOutbox()}
            />
          }
        />
        <Route
          path="/settings"
          element={
            <SettingsPage
              settings={settings}
              darkMode={darkMode}
              onToggleDarkMode={setDarkMode}
            />
          }
        />
      </Routes>

      <PrintPreviewModal
        open={previewState.open}
        invoice={previewState.invoice}
        initialFormat={previewState.format}
        isReprint={previewState.isReprint}
        settings={settings}
        onUpdateFormatPrefs={async (fmt, opts: PrintFormatOptions) => {
          await updateSettings({
            ...settings,
            printers: {
              ...settings.printers,
              lastUsedFormat: fmt,
              formatOptions: {
                ...settings.printers.formatOptions,
                [fmt]: opts,
              },
            },
          });
        }}
        onClose={() => setPreviewState((s) => ({ ...s, open: false }))}
      />
    </AppShell>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}

export default App;
