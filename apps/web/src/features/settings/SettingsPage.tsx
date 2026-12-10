import React, { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Database,
  Download,
  Globe,
  Info,
  Printer,
  RefreshCw,
  Save,
  ScanBarcode,
  Shield,
  Store,
  Upload,
} from 'lucide-react';
import type { PharmacySettings, PrintFormat, UserRole } from '@medpulse/shared';
import { db } from '../../db/dexie';
import { updateSettings } from '../../db/repositories/posRepository';
import {
  getConfiguredApiBaseUrl,
  setConfiguredApiBaseUrl,
  syncService,
} from '../../sync/SyncService';
import { checkForAppUpdates, type UpdateStatus } from '../../utils/updater';
import { useAppVersion } from '../../utils/appVersion';
import { useAuthStore } from '../../stores/useAuthStore';
import { useToastStore } from '../../stores/useToastStore';
import { BrandLogo, Button, Input, StatusBadge, Tabs } from '../../components/ui';

type SettingsTab = 'PHARMACY' | 'BILLING' | 'PRINTERS' | 'ROLES' | 'BACKUP';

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

  const [editingSocials, setEditingSocials] = useState(false);
  const [socials, setSocials] = useState<{
    github: string;
    linkedin: string;
    twitter: string;
    instagram: string;
    email: string;
  }>(() => {
    if (typeof window === 'undefined') {
      return { github: '', linkedin: '', twitter: '', instagram: '', email: '' };
    }
    try {
      const raw = window.localStorage.getItem('pharmacy_bills_author_socials');
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore
    }
    return { github: '', linkedin: '', twitter: '', instagram: '', email: '' };
  });

  // Editable credentials for the active signed-in operator
  const currentUserObj =
    draft.users.find((u) => u.id === draft.activeUser.id) ?? draft.users[0];
  const [credUserCode, setCredUserCode] = useState(
    currentUserObj?.userCode ?? '0000'
  );
  const [credEmail, setCredEmail] = useState(
    currentUserObj?.email ?? 'admin@medpulse.in'
  );
  const [credName, setCredName] = useState(currentUserObj?.name ?? '');
  const [credPin, setCredPin] = useState(currentUserObj?.pin ?? '0000');

  const conflicts =
    useLiveQuery(() => db.syncConflicts.orderBy('resolvedAt').reverse().toArray(), []) ?? [];

  const handleSave = async () => {
    await updateSettings(draft);
    pushToast({ kind: 'success', title: 'Settings saved locally and queued for sync' });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraft({
          ...draft,
          profile: { ...draft.profile, logoDataUrl: reader.result },
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExportFullBackup = async () => {
    const [
      items,
      batches,
      stockMovements,
      customers,
      customerLedger,
      invoices,
      invoiceReturns,
      scheduleHRegister,
      expenses,
      allSettings,
    ] = await Promise.all([
      db.items.toArray(),
      db.batches.toArray(),
      db.stockMovements.toArray(),
      db.customers.toArray(),
      db.customerLedger.toArray(),
      db.invoices.toArray(),
      db.invoiceReturns.toArray(),
      db.scheduleHRegister.toArray(),
      db.expenses.toArray(),
      db.settings.toArray(),
    ]);

    const payload = {
      exportedAt: new Date().toISOString(),
      version: 1,
      data: {
        items,
        batches,
        stockMovements,
        customers,
        customerLedger,
        invoices,
        invoiceReturns,
        scheduleHRegister,
        expenses,
        settings: allSettings,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pharmacy-bills-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ kind: 'success', title: 'Full JSON backup downloaded' });
  };

  const handleRestoreBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as {
        data: {
          items?: unknown[];
          batches?: unknown[];
          stockMovements?: unknown[];
          customers?: unknown[];
          customerLedger?: unknown[];
          invoices?: unknown[];
          invoiceReturns?: unknown[];
          scheduleHRegister?: unknown[];
          expenses?: unknown[];
        };
      };
      if (!parsed.data) throw new Error('Invalid backup structure');
      await db.transaction(
        'rw',
        [
          db.items,
          db.batches,
          db.stockMovements,
          db.customers,
          db.customerLedger,
          db.invoices,
          db.invoiceReturns,
          db.scheduleHRegister,
          db.expenses,
        ],
        async () => {
          if (parsed.data.items) await db.items.bulkPut(parsed.data.items as never[]);
          if (parsed.data.batches) await db.batches.bulkPut(parsed.data.batches as never[]);
          if (parsed.data.stockMovements)
            await db.stockMovements.bulkPut(parsed.data.stockMovements as never[]);
          if (parsed.data.customers)
            await db.customers.bulkPut(parsed.data.customers as never[]);
          if (parsed.data.customerLedger)
            await db.customerLedger.bulkPut(parsed.data.customerLedger as never[]);
          if (parsed.data.invoices)
            await db.invoices.bulkPut(parsed.data.invoices as never[]);
          if (parsed.data.invoiceReturns)
            await db.invoiceReturns.bulkPut(parsed.data.invoiceReturns as never[]);
          if (parsed.data.scheduleHRegister)
            await db.scheduleHRegister.bulkPut(parsed.data.scheduleHRegister as never[]);
          if (parsed.data.expenses)
            await db.expenses.bulkPut(parsed.data.expenses as never[]);
        }
      );
      pushToast({ kind: 'success', title: 'Backup restored successfully' });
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
            Store profile, GST slabs, printers, user roles, barcode test, and backups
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
          { id: 'ROLES', label: 'Users & Roles' },
          { id: 'BACKUP', label: 'Backup, Scanner & Sync' },
        ]}
      />

      {tab === 'PHARMACY' && (
        <div className="elevation-1 rounded-xl p-4 space-y-4">
          <div className="flex items-center gap-4">
            {draft.profile.logoDataUrl && (
              <img
                src={draft.profile.logoDataUrl}
                alt="Pharmacy Logo"
                className="w-14 h-14 rounded-lg border border-slate-200 object-contain bg-white p-1"
              />
            )}
            <label className="inline-flex items-center gap-2 h-10 px-3 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold cursor-pointer">
              <Store className="w-4 h-4 text-primary" />
              <span>Upload Pharmacy Logo</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleLogoUpload}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <Input
              label="Pharmacy Name"
              value={draft.profile.name}
              onChange={(e) =>
                setDraft({ ...draft, profile: { ...draft.profile, name: e.target.value } })
              }
            />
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

      {tab === 'ROLES' && (
        <div className="elevation-1 rounded-xl p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(['OWNER', 'PHARMACIST', 'CASHIER'] as UserRole[]).map((role) => (
              <Input
                key={role}
                label={`${role} Max Discount Cap (%)`}
                type="number"
                min={0}
                max={100}
                value={draft.roleDiscountCapsBps[role] / 100}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    roleDiscountCapsBps: {
                      ...draft.roleDiscountCapsBps,
                      [role]: Math.round(Number(e.target.value) * 100),
                    },
                  })
                }
              />
            ))}
          </div>

          <div>
            <div className="text-xs font-bold uppercase text-on-surface-variant mb-2">
              Switch Active Operator
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {draft.users.map((u) => {
                const isActive = draft.activeUser.id === u.id;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        activeUser: { id: u.id, name: u.name, role: u.role },
                      })
                    }
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      isActive
                        ? 'bg-[#F0FDFA] border-primary'
                        : 'bg-white border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold">{u.name}</span>
                      <Shield className="w-4 h-4 text-primary" />
                    </div>
                    <div className="text-xs font-mono text-on-surface-variant mt-1">
                      Role: {u.role} · Cap {draft.roleDiscountCapsBps[u.role] / 100}%
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 mt-1 truncate">
                      ID: {u.userCode ?? u.id} · {u.email ?? 'No email'}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {!authSession?.isGuest && currentUserObj && (
            <div className="border-t border-slate-200 pt-4 space-y-3">
              <div>
                <div className="text-sm font-bold text-on-surface">
                  Change Active Operator User ID, Email & Password / PIN
                </div>
                <p className="text-xs text-on-surface-variant">
                  Update credentials for <strong>{currentUserObj.name}</strong> (e.g., replace default 0000 / 0000).
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <Input
                  label="Display Name"
                  value={credName}
                  onChange={(e) => setCredName(e.target.value)}
                />
                <Input
                  label="User ID"
                  value={credUserCode}
                  onChange={(e) => setCredUserCode(e.target.value.toUpperCase())}
                  className="font-mono"
                />
                <Input
                  label="Email"
                  type="email"
                  value={credEmail}
                  onChange={(e) => setCredEmail(e.target.value)}
                />
                <Input
                  label="New PIN / Password"
                  value={credPin}
                  onChange={(e) => setCredPin(e.target.value)}
                  className="font-mono"
                />
              </div>
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={async () => {
                    if (!credUserCode.trim() || !credPin.trim() || !credName.trim()) {
                      pushToast({
                        kind: 'error',
                        title: 'User ID, Name, and PIN cannot be empty',
                      });
                      return;
                    }
                    const nextUsers = draft.users.map((u) =>
                      u.id === currentUserObj.id
                        ? {
                            ...u,
                            name: credName.trim(),
                            userCode: credUserCode.trim(),
                            email: credEmail.trim(),
                            pin: credPin.trim(),
                          }
                        : u
                    );
                    const nextDraft: PharmacySettings = {
                      ...draft,
                      users: nextUsers,
                      activeUser: {
                        ...draft.activeUser,
                        name: credName.trim(),
                      },
                    };
                    setDraft(nextDraft);
                    await updateSettings(nextDraft);
                    updateSessionCredentials({
                      userCode: credUserCode.trim(),
                      email: credEmail.trim(),
                      name: credName.trim(),
                    });
                    pushToast({
                      kind: 'success',
                      title: 'Operator User ID & Password updated',
                    });
                  }}
                >
                  Update Credentials
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'BACKUP' && (
        <div className="space-y-4">
          <div className="elevation-1 rounded-xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-on-surface">
              Local Backup & Restore (IndexedDB Snapshot)
            </h3>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                icon={<Download className="w-4 h-4" />}
                onClick={handleExportFullBackup}
              >
                Export Full Backup (.json)
              </Button>
              <label className="inline-flex items-center gap-2 h-10 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold cursor-pointer">
                <Upload className="w-4 h-4 text-primary" />
                <span>Restore Backup (.json)</span>
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={handleRestoreBackup}
                />
              </label>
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

      {/* About Section — Always at the very bottom of Hardware & Settings */}
      <section
        aria-label="About Pharmacy Bills"
        className="elevation-1 rounded-xl p-4 space-y-3 border-t-2 border-t-primary"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <BrandLogo size={42} />
            <div>
              <h2 className="text-base font-bold text-on-surface">
                About (Dipanjan Baidya)
              </h2>
              <p className="text-xs font-mono text-primary font-semibold mt-0.5">
                Pharmacy Bills · Version {appVersion}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={updateStatus?.phase === 'CHECKING' || updateStatus?.phase === 'INSTALLING'}
              icon={
                <RefreshCw
                  className={`w-3.5 h-3.5 ${
                    updateStatus?.phase === 'CHECKING' || updateStatus?.phase === 'INSTALLING'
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
                      : res.phase === 'UP_TO_DATE' || res.phase === 'UPDATE_INSTALLED'
                        ? 'success'
                        : 'info',
                  title:
                    res.phase === 'FAILED'
                      ? 'Update Check Failed'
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
                : updateStatus?.phase === 'INSTALLING'
                  ? 'Installing…'
                  : 'Check for Updates'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={<Globe className="w-3.5 h-3.5" />}
              onClick={() => setEditingSocials((v) => !v)}
            >
              {editingSocials ? 'Close Socials Editor' : 'Edit Social IDs'}
            </Button>
          </div>
        </div>

        {updateStatus && (
          <div
            role="status"
            className={`px-3 py-2 rounded-lg border text-xs font-medium ${
              updateStatus.phase === 'FAILED'
                ? 'bg-status-crimson-bg border-red-200 text-status-crimson-text'
                : updateStatus.phase === 'UP_TO_DATE' || updateStatus.phase === 'UPDATE_INSTALLED'
                  ? 'bg-status-emerald-bg border-emerald-200 text-status-emerald-text'
                  : 'bg-surface-container-low border-slate-200 text-on-surface'
            }`}
          >
            {updateStatus.message}
          </div>
        )}

        <p className="text-xs text-on-surface-variant leading-relaxed">
          <strong>Pharmacy Bills v{appVersion}</strong> is an offline-first retail pharmacy billing (POS), batch/FEFO stock ledger, customer dues, expenses, GST analytics, and multi-format print system (80 mm Thermal, A5 Landscape, A4 Portrait) engineered with React, TypeScript, Rust/Tauri desktop packaging, and Neon PostgreSQL sync readiness.
        </p>

        {editingSocials ? (
          <div className="p-3 rounded-lg bg-surface-container-low border border-slate-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              <Input
                label="GitHub User ID"
                placeholder="@your-github"
                value={socials.github}
                onChange={(e) => setSocials({ ...socials, github: e.target.value })}
                className="font-mono text-xs"
              />
              <Input
                label="LinkedIn User ID"
                placeholder="in/your-linkedin"
                value={socials.linkedin}
                onChange={(e) => setSocials({ ...socials, linkedin: e.target.value })}
                className="font-mono text-xs"
              />
              <Input
                label="X / Twitter User ID"
                placeholder="@your-handle"
                value={socials.twitter}
                onChange={(e) => setSocials({ ...socials, twitter: e.target.value })}
                className="font-mono text-xs"
              />
              <Input
                label="Instagram User ID"
                placeholder="@your-instagram"
                value={socials.instagram}
                onChange={(e) => setSocials({ ...socials, instagram: e.target.value })}
                className="font-mono text-xs"
              />
              <Input
                label="Contact Email"
                type="email"
                placeholder="you@example.com"
                value={socials.email}
                onChange={(e) => setSocials({ ...socials, email: e.target.value })}
                className="font-mono text-xs"
              />
            </div>
            <div className="flex justify-end">
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  window.localStorage.setItem(
                    'pharmacy_bills_author_socials',
                    JSON.stringify(socials)
                  );
                  setEditingSocials(false);
                  pushToast({ kind: 'success', title: 'Developer social IDs saved' });
                }}
              >
                Save Social IDs
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="font-semibold text-on-surface-variant">Socials:</span>
            {[
              { label: 'GitHub', val: socials.github },
              { label: 'LinkedIn', val: socials.linkedin },
              { label: 'X / Twitter', val: socials.twitter },
              { label: 'Instagram', val: socials.instagram },
              { label: 'Email', val: socials.email },
            ].map((s) => (
              <span
                key={s.label}
                className="px-2 py-1 rounded bg-surface-container-low border border-slate-200 font-mono text-[11px] text-on-surface"
              >
                <strong>{s.label}:</strong> {s.val.trim() || 'Not set'}
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
