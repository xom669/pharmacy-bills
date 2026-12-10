import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutGrid,
  Package,
  ReceiptIndianRupee,
  BarChart3,
  Wallet,
  Settings,
  ShieldCheck,
  ShieldAlert,
} from 'lucide-react';
import { BrandLogo, ShortcutBadge } from '../ui';
import type { PharmacySettings } from '@medpulse/shared';
import { useAppVersion } from '../../utils/appVersion';

interface SidebarProps {
  settings: PharmacySettings;
  scheduleHCompliant: boolean;
  scheduleHPendingCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS = [
  { path: '/', label: 'Sales (Invoice POS)', shortcut: 'F1', icon: LayoutGrid },
  { path: '/stock', label: 'Items / Stock', shortcut: 'F3', icon: Package },
  { path: '/dues', label: 'Customer Dues', shortcut: 'F4', icon: ReceiptIndianRupee },
  { path: '/reports', label: 'Reports & Analytics', shortcut: 'F5', icon: BarChart3 },
  { path: '/expenses', label: 'Expenses', shortcut: 'F6', icon: Wallet },
  { path: '/settings', label: 'Settings & Hardware', shortcut: 'F10', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  settings,
  scheduleHCompliant,
  scheduleHPendingCount,
  mobileOpen,
  onCloseMobile,
}) => {
  const appVersion = useAppVersion();
  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed left-0 top-0 bottom-0 w-72 bg-surface-container-lowest border-r border-slate-200 flex flex-col z-50 transition-transform lg:translate-x-0 no-print ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 bg-surface-container-low border-b border-slate-200 flex items-start gap-3">
          {settings.profile.logoDataUrl ? (
            <img
              src={settings.profile.logoDataUrl}
              alt={settings.profile.name}
              className="h-9 max-w-[72px] w-auto rounded-lg object-contain bg-white border border-slate-200 p-0.5 shrink-0"
            />
          ) : (
            <BrandLogo size={36} />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold text-primary leading-snug break-words">
              {settings.profile.name}
            </div>
            <div className="text-[11px] font-mono text-on-surface-variant mt-0.5 break-all">
              {settings.profile.dlNo ? `DL: ${settings.profile.dlNo}` : `v${appVersion} · Pharmacy Bills`}
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={onCloseMobile}
                className={({ isActive }) =>
                  `flex items-center justify-between px-3 py-2.5 rounded-lg text-sm transition-colors min-h-[44px] ${
                    isActive
                      ? 'bg-primary-container text-on-primary-container font-semibold'
                      : 'text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface font-medium'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </div>
                    <ShortcutBadge
                      keys={item.shortcut}
                      variant={isActive ? 'on-primary' : 'light'}
                    />
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 bg-surface-container-low border-t border-slate-200">
          <div className="p-2.5 bg-white rounded-lg border border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {scheduleHCompliant ? (
                <ShieldCheck className="w-4 h-4 text-status-emerald shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-status-violet shrink-0" />
              )}
              <span className="text-xs font-medium text-on-surface truncate">
                Schedule-H / Narcotic
              </span>
            </div>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold uppercase whitespace-nowrap ${
                scheduleHCompliant
                  ? 'bg-status-emerald-bg text-status-emerald-text'
                  : 'bg-status-violet-bg text-status-violet-text'
              }`}
            >
              {scheduleHCompliant
                ? 'Compliant'
                : `${scheduleHPendingCount} Needs Rx`}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
};
