import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  CheckCircle2,
  Database,
  Download,
  Info,
  Pencil,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  ScanBarcode,
  Store,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  PHARMACY_NAME_FONTS,
  resolvePharmacyNameFontFamily,
  type PharmacyNameFont,
  type PharmacySettings,
  type PrintFormat,
} from '@medpulse/shared';
import { db } from '../../db/dexie';
import { DEFAULT_LOGO_SVG } from '../../db/defaults';
import { updateSettings } from '../../db/repositories/posRepository';
import {
  getConfiguredApiBaseUrl,
  setConfiguredApiBaseUrl,
  syncService,
} from '../../sync/SyncService';
import { checkForAppUpdates, type UpdateStatus } from '../../utils/updater';
import { useAppVersion } from '../../utils/appVersion';
import {
  exportBackupToFile,
  importBackupViaTauriDialog,
  restoreFullBackupPayload,
} from '../../utils/backup';
import { isTauriDesktop } from '../../utils/appVersion';
import { useAuthStore } from '../../stores/useAuthStore';
import { useToastStore } from '../../stores/useToastStore';
import { BrandLogo, Button, Input, StatusBadge, Tabs } from '../../components/ui';
import { LogoEditorModal } from '../../components/settings/LogoEditorModal';
import { SecurityUsersPanel } from '../../components/settings/SecurityUsersPanel';
import { readFileAsDataUrl } from '../../utils/logoImage';

type SettingsTab = 'PHARMACY' | 'BILLING' | 'PRINTERS' | 'SECURITY' | 'BACKUP';

interface SettingsPageProps {
  settings: PharmacySettings;
  darkMode: boolean;
  onToggleDarkMode: (val: boolean) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  settings,
  darkMode,
  onToggleDarkMode,
}) => {
  const pushToast = useToastStore((s) => s.pushToast);
  const appVersion = useAppVersion();
  const authSession = useAuthStore((s) => s.session);
  const updateSessionCredentials = useAuthStore((s) => s.updateSessionCredentials);
  const [tab, setTab] = useState<SettingsTab>('PHARMACY');
  const [draft, setDraft] = useState<PharmacySettings>(() => structuredClone(settings));
  const [scannerTest, setScannerTest] = useState('');
  const [apiUrl, setApiUrl] = useState(() => getConfiguredApiBaseUrl());
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus | null>(null);
  const [logoEditorSrc, setLogoEditorSrc] = useState<string | null>(null);

  const conflicts =
    useLiveQuery(() => db.syncConflicts.orderBy('resolvedAt').reverse().toArray(), []) ?? [];

  const handleSave = async () => {
    await updateSettings(draft);
    pushToast({ kind: 'success', title: 'Settings saved locally and queued for sync' });
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setLogoEditorSrc(dataUrl);
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Logo upload failed',
        description: err instanceof Error ? err.message : 'Unable to load image file',
      });
    }
    e.target.value = '';
  };

  const handleApplyEditedLogo = async (logoDataUrl: string) => {
    const nextDraft: PharmacySettings = {
      ...draft,
      profile: { ...draft.profile, logoDataUrl },
    };
    setDraft(nextDraft);
    await updateSettings(nextDraft);
    pushToast({
      kind: 'success',
      title: 'Pharmacy logo updated',
      description: 'Automatically resized for 80mm thermal, A5, and A4 bills.',
    });
  };

  const handleSetLogoImmediate = async (logoDataUrl: string, toastTitle: string) => {
    const nextDraft: PharmacySettings = {
      ...draft,
      profile: { ...draft.profile, logoDataUrl },
    };
    setDraft(nextDraft);
    await updateSettings(nextDraft);
    pushToast({ kind: 'success', title: toastTitle });
  };

  const handleExportFullBackup = async () => {
    try {
      const result = await exportBackupToFile();
      if (!result.saved) return;
      pushToast({
        kind: 'success',
        title: 'Full JSON backup exported',
        description: result.path ? `Saved to ${result.path}` : undefined,
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Backup export failed',
        description: err instanceof Error ? err.message : 'Unable to save backup file',
      });
    }
  };

  const handleImportBackupDesktop = async () => {
    try {
      const res = await importBackupViaTauriDialog();
      if (!res.imported) return;
      pushToast({
        kind: 'success',
        title: 'Backup restored successfully',
        description: `Imported ${res.itemCount ?? 0} products and ${res.invoiceCount ?? 0} invoices.`,
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Restore failed',
        description: err instanceof Error ? err.message : 'Invalid JSON file',
      });
    }
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await restoreFullBackupPayload(await file.text());
      pushToast({
        kind: 'success',
        title: 'Backup restored successfully',
        description: `Imported ${res.itemCount} products and ${res.invoiceCount} invoices.`,
      });
    } catch (err) {
      pushToast({
        kind: 'error',
        title: 'Restore failed',
        description: err instanceof Error ? err.message : 'Invalid JSON file',
      });
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-on-surface">Settings & Hardware</h1>
          <p className="text-xs text-on-surface-variant">
            Store profile, GST slabs, printers, authentications &amp; security, barcode test, and backups
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleDarkMode(!darkMode)}
            className="h-10 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-on-surface"
          >
            Theme: {darkMode ? 'Dark' : 'Light (Default)'}
          </button>
          <Button
            variant="primary"
            icon={<Save className="w-4 h-4" />}
            onClick={handleSave}
          >
            Save Settings
          </Button>
        </div>
      </div>

      <Tabs
        activeId={tab}
        onChange={setTab}
        items={[
          { id: 'PHARMACY', label: 'Pharmacy Profile' },
          { id: 'BILLING', label: 'Billing & GST' },
          { id: 'PRINTERS', label: 'Printers & Kiosk' },
          { id: 'SECURITY', label: 'Authentications & Security' },
          { id: 'BACKUP', label: 'Backup, Scanner & Sync' },
        ]}
      />

      {tab === 'PHARMACY' && (
        <div className="elevation-1 rounded-xl p-4 space-y-4">
          {/* Pharmacy Logo Upload + Editor */}
          <div className="p-3.5 rounded-xl bg-surface-container-low border border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {draft.profile.logoDataUrl ? (
                <img
                  src={draft.profile.logoDataUrl}
                  alt="Pharmacy Logo"
                  className="h-14 max-w-[120px] w-auto rounded-lg border border-slate-200 object-contain bg-white p-1.5"
                />
              ) : (
                <div className="h-14 w-24 rounded-lg border border-dashed border-slate-300 bg-white flex items-center justify-center text-[11px] text-on-surface-variant text-center px-2">
                  No Logo Set
                </div>
              )}
              <div>
                <div className="text-xs font-bold text-on-surface">
                  Pharmacy Bill Logo (Optional — Upload or Edit Anytime)
                </div>
                <p className="text-[11px] text-on-surface-variant mt-0.5 max-w-md">
                  Even large pictures are automatically resized into a compact 1 cm × 1 cm square on 80mm thermal rolls, A5, and A4 sheets so printing never spans extra pages.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-on-surface cursor-pointer">
                <Store className="w-3.5 h-3.5 text-primary" />
                <span>{draft.profile.logoDataUrl ? 'Change Picture' : 'Upload Logo'}</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleLogoUpload}
                />
              </label>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                disabled={!draft.profile.logoDataUrl}
                icon={<Pencil className="w-3.5 h-3.5" />}
                onClick={() => {
                  if (draft.profile.logoDataUrl) {
                    setLogoEditorSrc(draft.profile.logoDataUrl);
                  }
                }}
              >
                Edit Logo
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                icon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() =>
                  void handleSetLogoImmediate(
                    DEFAULT_LOGO_SVG,
                    'Default brand logo applied'
                  )
                }
              >
                Default
              </Button>
              {draft.profile.logoDataUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  icon={<Trash2 className="w-3.5 h-3.5" />}
                  onClick={() =>
                    void handleSetLogoImmediate('', 'Pharmacy logo removed')
                  }
                >
                  Remove Logo
                </Button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Input
              label="Pharmacy Name"
              value={draft.profile.name}
              onChange={(e) =>
                setDraft({ ...draft, profile: { ...draft.profile, name: e.target.value } })
              }
            />
            <div>
              <label
                htmlFor="pharmacy-name-font"
                className="block text-xs font-semibold text-on-surface-variant mb-1"
              >
                Bill Business Name Font
              </label>
              <select
                id="pharmacy-name-font"
                value={draft.profile.nameFontFamily ?? 'MODERN_SANS'}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    profile: {
                      ...draft.profile,
                      nameFontFamily: e.target.value as PharmacyNameFont,
                    },
                  })
                }
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm"
              >
                {PHARMACY_NAME_FONTS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2 rounded-lg border border-slate-200 bg-white p-3 flex items-center gap-3">
              {draft.profile.logoDataUrl && (
                <img
                  src={draft.profile.logoDataUrl}
                  alt="Bill Header Preview Logo"
                  style={{ maxWidth: '72px', maxHeight: '42px', width: 'auto', height: 'auto' }}
                  className="object-contain shrink-0"
                />
              )}
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-on-surface-variant">
                  Live Bill Header Preview
                </div>
                <div
                  className="text-lg font-bold text-slate-900 truncate"
                  style={{ fontFamily: resolvePharmacyNameFontFamily(draft.profile.nameFontFamily) }}
                >
                  {draft.profile.name || 'Your Pharmacy Name'}
                </div>
                <div className="text-[11px] text-slate-600 truncate">
                  {draft.profile.address || 'Store address'} ·{' '}
                  {draft.profile.dlNo ? `DL: ${draft.profile.dlNo}` : 'DL No'}
                </div>
              </div>
            </div>
            <Input
              label="Phone"
              value={draft.profile.phone}
              onChange={(e) =>
                setDraft({ ...draft, profile: { ...draft.profile, phone: e.target.value } })
              }
            />
            <Input
              label="Drug License No (D.L. No)"
              value={draft.profile.dlNo}
              onChange={(e) =>
                setDraft({ ...draft, profile: { ...draft.profile, dlNo: e.target.value } })
              }
            />
            <Input
              label="GSTIN"
              value={draft.profile.gstin}
              onChange={(e) =>
                setDraft({ ...draft, profile: { ...draft.profile, gstin: e.target.value } })
              }
            />
            <Input
              label="State Name"
              value={draft.profile.stateName}
              onChange={(e) =>
                setDraft({ ...draft, profile: { ...draft.profile, stateName: e.target.value } })
              }
            />
            <Input
              label="UPI VPA ID (for Receipt QR)"
              value={draft.profile.upiId ?? ''}
              onChange={(e) =>
                setDraft({ ...draft, profile: { ...draft.profile, upiId: e.target.value } })
              }
            />
            <div className="md:col-span-2">
              <Input
                label="Address"
                value={draft.profile.address}
                onChange={(e) =>
                  setDraft({ ...draft, profile: { ...draft.profile, address: e.target.value } })
                }
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Invoice Terms & Conditions
              </label>
              <textarea
                rows={2}
                value={draft.profile.termsAndConditions}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    profile: { ...draft.profile, termsAndConditions: e.target.value },
                  })
                }
                className="w-full rounded border border-slate-300 bg-white p-2.5 text-sm"
              />
            </div>
          </div>
        </div>
      )}

      {tab === 'BILLING' && (
        <div className="elevation-1 rounded-xl p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Input
              label="Counter ID"
              value={draft.counterId}
              onChange={(e) => setDraft({ ...draft, counterId: e.target.value })}
            />
            <Input
              label="Invoice Prefix (e.g. INV-)"
              value={draft.invoicePrefix}
              onChange={(e) => setDraft({ ...draft, invoicePrefix: e.target.value })}
            />
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Sequence Reset Rule
              </label>
              <select
                value={draft.invoiceResetRule}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    invoiceResetRule: e.target.value as 'DAILY' | 'NEVER',
                  })
                }
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm"
              >
                <option value="DAILY">Reset Daily</option>
                <option value="NEVER">Continuous (Never Reset)</option>
              </select>
            </div>
            <Input
              label="Near-Expiry Threshold (Days)"
              type="number"
              min={7}
              max={365}
              value={draft.nearExpiryDays}
              onChange={(e) =>
                setDraft({ ...draft, nearExpiryDays: Number(e.target.value) })
              }
            />
            <Input
              label="GST Slabs (% comma-separated)"
              value={draft.gstSlabsBps.map((b) => b / 100).join(', ')}
              onChange={(e) => {
                const arr = e.target.value
                  .split(',')
                  .map((s) => Math.round(parseFloat(s.trim()) * 100))
                  .filter((n) => !Number.isNaN(n) && n >= 0);
                if (arr.length > 0) setDraft({ ...draft, gstSlabsBps: arr });
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
            <label className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-white text-sm">
              <span>Allow Negative Stock (Admin Override)</span>
              <input
                type="checkbox"
                checked={draft.allowNegativeStock}
                onChange={(e) =>
                  setDraft({ ...draft, allowNegativeStock: e.target.checked })
                }
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-white text-sm">
              <span>Enable Inter-State IGST by Default</span>
              <input
                type="checkbox"
                checked={draft.defaultIgst}
                onChange={(e) => setDraft({ ...draft, defaultIgst: e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-white text-sm">
              <span>Enable Customer Loyalty Points</span>
              <input
                type="checkbox"
                checked={draft.enableLoyalty}
                onChange={(e) => setDraft({ ...draft, enableLoyalty: e.target.checked })}
              />
            </label>
            <label className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-white text-sm">
              <span>Dark Theme (Optional)</span>
              <input
                type="checkbox"
                checked={darkMode}
                onChange={(e) => onToggleDarkMode(e.target.checked)}
              />
            </label>
          </div>
        </div>
      )}

      {tab === 'PRINTERS' && (
        <div className="elevation-1 rounded-xl p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Default Paper Format
              </label>
              <select
                value={draft.printers.defaultFormat}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    printers: {
                      ...draft.printers,
                      defaultFormat: e.target.value as PrintFormat,
                    },
                  })
                }
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm"
              >
                <option value="THERMAL_80">80 mm Thermal</option>
                <option value="A5_LANDSCAPE">A5 Landscape</option>
                <option value="A4_PORTRAIT">A4 Portrait</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1">
                Thermal Roll Width
              </label>
              <select
                value={draft.printers.thermalWidthMm}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    printers: {
                      ...draft.printers,
                      thermalWidthMm: Number(e.target.value) as 80 | 58,
                    },
                  })
                }
                className="w-full h-10 rounded border border-slate-300 bg-white px-2.5 text-sm"
              >
                <option value={80}>80 mm (Standard)</option>
                <option value={58}>58 mm (Compact)</option>
              </select>
            </div>
            <label className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-white text-sm">
              <span>Auto-open Print Preview After Save</span>
              <input
                type="checkbox"
                checked={draft.printers.autoPrintAfterSave}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    printers: {
                      ...draft.printers,
                      autoPrintAfterSave: e.target.checked,
                    },
                  })
                }
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <Input
              label="Thermal Printer Name"
              value={draft.printers.defaultPrinterNames.THERMAL_80}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  printers: {
                    ...draft.printers,
                    defaultPrinterNames: {
                      ...draft.printers.defaultPrinterNames,
                      THERMAL_80: e.target.value,
                    },
                  },
                })
              }
            />
            <Input
              label="A5 Printer Name"
              value={draft.printers.defaultPrinterNames.A5_LANDSCAPE}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  printers: {
                    ...draft.printers,
                    defaultPrinterNames: {
                      ...draft.printers.defaultPrinterNames,
                      A5_LANDSCAPE: e.target.value,
                    },
                  },
                })
              }
            />
            <Input
              label="A4 Printer Name"
              value={draft.printers.defaultPrinterNames.A4_PORTRAIT}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  printers: {
                    ...draft.printers,
                    defaultPrinterNames: {
                      ...draft.printers.defaultPrinterNames,
                      A4_PORTRAIT: e.target.value,
                    },
                  },
                })
              }
            />
          </div>

          <div className="p-3 rounded-lg bg-surface-container-low border border-slate-200 text-xs space-y-1">
            <div className="font-bold text-on-surface flex items-center gap-1.5">
              <Printer className="w-4 h-4 text-primary" />
              <span>One-Click Silent Thermal Printing in Chrome / Edge</span>
            </div>
            <p className="text-on-surface-variant">
              Launch Chrome or Edge with <code className="font-mono bg-white px-1 rounded">--kiosk-printing</code> flag
              and set your 80 mm thermal printer as the OS default to print immediately when pressing{' '}
              <code className="font-mono bg-white px-1 rounded">Enter</code> in Print Preview.
            </p>
          </div>
        </div>
      )}

      {tab === 'SECURITY' && (
        <SecurityUsersPanel
          draft={draft}
          authSession={authSession}
          onDraftChange={setDraft}
          onPersistSettings={async (nextDraft, toastTitle) => {
            setDraft(nextDraft);
            await updateSettings(nextDraft);
            pushToast({ kind: 'success', title: toastTitle });
          }}
          onSyncSessionCredentials={updateSessionCredentials}
          onNotifyError={(title, description) =>
            pushToast({ kind: 'error', title, description })
          }
        />
      )}

      {tab === 'BACKUP' && (
        <div className="space-y-4">
          <div className="elevation-1 rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-on-surface">
              Local Backup & Restore (IndexedDB Snapshot)
            </h3>
            <p className="text-xs text-status-amber-text bg-status-amber-bg border border-amber-200 rounded-lg px-3 py-2">
              Data is currently stored in WebView2 IndexedDB &amp; localStorage. Uninstalling the app or clearing WebView2 profile data can wipe local records—export a JSON backup before updating. Automatic pre-update backups are saved to <code className="font-mono">Documents\PharmacyBills\backups</code>.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                icon={<Download className="w-4 h-4" />}
                onClick={handleExportFullBackup}
              >
                Export Full Backup (.json)
              </Button>
              {isTauriDesktop() ? (
                <Button
                  variant="secondary"
                  icon={<Upload className="w-4 h-4 text-primary" />}
                  onClick={handleImportBackupDesktop}
                >
                  Import Backup (.json)
                </Button>
              ) : (
                <label className="inline-flex items-center gap-2 h-10 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold cursor-pointer">
                  <Upload className="w-4 h-4 text-primary" />
                  <span>Import Backup (.json)</span>
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={handleRestoreBackup}
                  />
                </label>
              )}
            </div>
          </div>

          <div className="elevation-1 rounded-xl p-4 space-y-2">
            <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
              <ScanBarcode className="w-4 h-4 text-primary" />
              <span>Barcode Scanner Wedge Test</span>
            </h3>
            <p className="text-xs text-on-surface-variant">
              Click below and scan any medicine strip barcode (e.g., 8901234500011) to verify HID keyboard input + trailing Enter.
            </p>
            <Input
              value={scannerTest}
              onChange={(e) => setScannerTest(e.target.value)}
              placeholder="Scan barcode here..."
              onKeyDown={(e) => {
                if (e.key === 'Enter' && scannerTest.trim()) {
                  pushToast({
                    kind: 'success',
                    title: 'Barcode captured',
                    description: `Scanned: ${scannerTest.trim()}`,
                  });
                }
              }}
            />
          </div>

          <div className="elevation-1 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
                <Database className="w-4 h-4 text-primary" />
                <span>Online Database Sync (Neon PostgreSQL Compatible)</span>
              </h3>
              <StatusBadge variant="info" label="Neon Ready" />
            </div>
            <p className="text-xs text-on-surface-variant">
              Point this terminal to your deployed Sync API connected to your free <strong>Neon PostgreSQL</strong> database (<code className="font-mono">DATABASE_URL</code> in <code className="font-mono">apps/api/.env</code>). Local billing continues offline if unreachable.
            </p>
            <div className="flex flex-wrap gap-2 items-end">
              <div className="flex-1 min-w-[240px]">
                <Input
                  label="Sync API URL"
                  value={apiUrl}
                  onChange={(e) => setApiUrl(e.target.value)}
                  placeholder="https://your-sync-api.example.com"
                  className="font-mono text-xs"
                />
              </div>
              <Button
                variant="primary"
                onClick={async () => {
                  setConfiguredApiBaseUrl(apiUrl);
                  await syncService.syncNow();
                  pushToast({
                    kind: 'success',
                    title: 'Sync endpoint saved',
                    description: getConfiguredApiBaseUrl() || 'Offline-only (no Sync API URL configured)',
                  });
                }}
              >
                Save & Test Sync
              </Button>
            </div>
          </div>

          <div className="elevation-1 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-on-surface flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-primary" />
                <span>Sync Conflict Log ({conflicts.length})</span>
              </h3>
              <StatusBadge variant="in-stock" label="Delta & Idempotent Safe" />
            </div>
            {conflicts.length === 0 ? (
              <p className="text-xs text-on-surface-variant">No sync conflicts recorded.</p>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
                {conflicts.map((c) => (
                  <div key={c.id} className="p-2.5 text-xs">
                    <div className="font-semibold">
                      {c.entityType} ({c.entityId})
                    </div>
                    <div className="text-on-surface-variant">{c.reason}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Software Info Section — Always at the bottom of Hardware & Settings */}
      <section
        aria-label="Software Info"
        className="elevation-1 rounded-xl p-5 space-y-4 border-t-2 border-t-primary"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <BrandLogo size={42} />
            <div>
              <h2 className="text-base font-bold text-on-surface">
                Software Info
              </h2>
              <p className="text-xs font-mono text-primary font-semibold mt-0.5">
                Pharmacy Bills · Version {appVersion} · Offline-First Pharmacy POS Suite
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={
                updateStatus?.phase === 'CHECKING' ||
                updateStatus?.phase === 'BACKING_UP' ||
                updateStatus?.phase === 'INSTALLING'
              }
              icon={
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    updateStatus?.phase === 'CHECKING' ||
                    updateStatus?.phase === 'BACKING_UP' ||
                    updateStatus?.phase === 'INSTALLING'
                      ? 'animate-spin'
                      : ''
                  }`}
                />
              }
              onClick={async () => {
                const res = await checkForAppUpdates((status) => {
                  setUpdateStatus(status);
                });
                setUpdateStatus(res);
                pushToast({
                  kind:
                    res.phase === 'FAILED'
                      ? 'error'
                      : res.phase === 'BLOCKED_ACTIVE_BILL'
                        ? 'warning'
                        : res.phase === 'UP_TO_DATE' || res.phase === 'UPDATE_INSTALLED'
                          ? 'success'
                          : 'info',
                  title:
                    res.phase === 'FAILED'
                      ? 'Update Failed'
                      : res.phase === 'BLOCKED_ACTIVE_BILL'
                        ? 'Finish Active Bill First'
                        : res.phase === 'UP_TO_DATE'
                          ? 'Up to Date'
                          : res.phase === 'UPDATE_INSTALLED'
                            ? 'Update Installing'
                            : 'Software Update Check',
                  description: res.message,
                });
              }}
            >
              {updateStatus?.phase === 'CHECKING'
                ? 'Checking…'
                : updateStatus?.phase === 'BACKING_UP'
                  ? 'Backing up…'
                  : updateStatus?.phase === 'INSTALLING'
                    ? 'Installing…'
                    : 'Check for Updates'}
            </Button>
          </div>
        </div>

        {updateStatus && (
          <div
            role="status"
            className={`px-3 py-2 rounded-lg border text-xs font-medium ${
              updateStatus.phase === 'FAILED'
                ? 'bg-status-crimson-bg border-red-200 text-status-crimson-text'
                : updateStatus.phase === 'BLOCKED_ACTIVE_BILL'
                  ? 'bg-status-amber-bg border-amber-200 text-status-amber-text'
                  : updateStatus.phase === 'UP_TO_DATE' || updateStatus.phase === 'UPDATE_INSTALLED'
                    ? 'bg-status-emerald-bg border-emerald-200 text-status-emerald-text'
                    : 'bg-surface-container-low border-slate-200 text-on-surface'
            }`}
          >
            {updateStatus.message}
          </div>
        )}

        <p className="text-xs text-on-surface-variant leading-relaxed">
          <strong>Pharmacy Bills</strong> is a complete billing, inventory, and store-management application designed specifically for retail pharmacies, chemist shops, and medical stores. It works smoothly at the counter even without an internet connection, keeping your medicines, bills, customer balances, and daily reports stored safely on your computer.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-surface-container-low border border-slate-200 space-y-1">
            <div className="font-bold text-on-surface flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>Counter Billing & Printing</span>
            </div>
            <p className="text-[11px] text-on-surface-variant leading-relaxed">
              Keyboard-first POS (<span className="font-mono">F1–F10</span>), barcode scanner support, strip + loose tablet billing, per-item or flat discounts, UPI QR codes, and instant receipts for <strong>80mm/58mm Thermal Rolls</strong>, <strong>A5</strong>, and <strong>A4</strong> printers with custom business logo &amp; font styling.
            </p>
          </div>

          <div className="p-3 rounded-lg bg-surface-container-low border border-slate-200 space-y-1">
            <div className="font-bold text-on-surface flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>Batch, Expiry &amp; Stock Control</span>
            </div>
            <p className="text-[11px] text-on-surface-variant leading-relaxed">
              Automatic stock deduction on every sale, FEFO (nearest-expiry first) batch selection, near-expiry and low-stock alerts, wholesaler purchase stock-in, opening stock setup, and quick manual stock tally adjustments.
            </p>
          </div>

          <div className="p-3 rounded-lg bg-surface-container-low border border-slate-200 space-y-1">
            <div className="font-bold text-on-surface flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" />
              <span>Dues, GST &amp; Data Safety</span>
            </div>
            <p className="text-[11px] text-on-surface-variant leading-relaxed">
              Tracks customer credit (udhari) payments, store expenses, Schedule-H/H1 compliance registers, GST tax summaries, full JSON export/restore backups, and automatic safety backups before every software update.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
          <div className="px-2.5 py-2 rounded-lg bg-surface-container-low border border-slate-200">
            <div className="text-on-surface-variant">Software</div>
            <div className="font-semibold text-on-surface">Pharmacy Bills</div>
          </div>
          <div className="px-2.5 py-2 rounded-lg bg-surface-container-low border border-slate-200">
            <div className="text-on-surface-variant">Installed Version</div>
            <div className="font-mono font-semibold text-on-surface">Version {appVersion}</div>
          </div>
          <div className="px-2.5 py-2 rounded-lg bg-surface-container-low border border-slate-200">
            <div className="text-on-surface-variant">Publisher</div>
            <div className="font-semibold text-on-surface">Dipanjan Baidya</div>
          </div>
          <div className="px-2.5 py-2 rounded-lg bg-surface-container-low border border-slate-200">
            <div className="text-on-surface-variant">Operation Mode</div>
            <div className="font-semibold text-on-surface">Offline-First &amp; Sync Ready</div>
          </div>
        </div>
      </section>

      <LogoEditorModal
        open={Boolean(logoEditorSrc)}
        initialSrc={logoEditorSrc ?? ''}
        pharmacyName={draft.profile.name}
        onSave={handleApplyEditedLogo}
        onClose={() => setLogoEditorSrc(null)}
      />
    </div>
  );
};
