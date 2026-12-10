import React, { useState } from 'react';
import {
  BadgeCheck,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Monitor,
  ShieldCheck,
  UserRound,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { PharmacySettings } from '@medpulse/shared';
import { BrandLogo, Button, Input, StatusBadge, Tabs } from '../../components/ui';
import { useAuthStore } from '../../stores/useAuthStore';
import { useSyncStore } from '../../stores/useSyncStore';
import { useAppVersion } from '../../utils/appVersion';

interface LoginPageProps {
  settings: PharmacySettings;
  onSuccess: () => void;
}

type LoginTab = 'USER_ID' | 'EMAIL';

export const LoginPage: React.FC<LoginPageProps> = ({ settings, onSuccess }) => {
  const appVersion = useAppVersion();
  const loginWithCredentials = useAuthStore((s) => s.loginWithCredentials);
  const loginAsGuest = useAuthStore((s) => s.loginAsGuest);
  const syncStatus = useSyncStore((s) => s.status);

  const hasOnlyDefaultZeroUser =
    settings.users.length === 1 &&
    (settings.users[0]?.userCode ?? '') === '0000' &&
    settings.users[0]?.pin === '0000';

  const [authMethod, setAuthMethod] = useState<LoginTab>('USER_ID');
  const [identifier, setIdentifier] = useState(hasOnlyDefaultZeroUser ? '0000' : '');
  const [secret, setSecret] = useState(hasOnlyDefaultZeroUser ? '0000' : '');
  const [counterId, setCounterId] = useState(settings.counterId || 'COUNTER-01');
  const [showSecret, setShowSecret] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleMethodChange = (nextMethod: LoginTab) => {
    setAuthMethod(nextMethod);
    setIdentifier(nextMethod === 'USER_ID' && hasOnlyDefaultZeroUser ? '0000' : '');
    setSecret(nextMethod === 'USER_ID' && hasOnlyDefaultZeroUser ? '0000' : '');
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await loginWithCredentials({
        method: authMethod,
        identifier,
        secret,
        counterId,
      });
      onSuccess();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuestLogin = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await loginAsGuest(counterId);
      onSuccess();
    } finally {
      setSubmitting(false);
    }
  };

  const isOnline = syncStatus !== 'OFFLINE';

  return (
    <div className="min-h-screen bg-surface text-on-surface flex flex-col justify-center items-center p-4 lg:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 elevation-1 rounded-xl overflow-hidden bg-white">
        {/* Left Brand Panel */}
        <div className="lg:col-span-5 bg-surface-container-low border-b lg:border-b-0 lg:border-r border-slate-200 p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              {settings.profile.logoDataUrl ? (
                <img
                  src={settings.profile.logoDataUrl}
                  alt={settings.profile.name}
                  className="h-11 max-w-[88px] w-auto rounded-lg border border-slate-200 bg-white object-contain p-1 shrink-0"
                />
              ) : (
                <BrandLogo size={44} />
              )}
              <div className="min-w-0">
                <div className="text-base font-bold text-primary leading-snug">
                  {settings.profile.name || 'Pharmacy Bills'}
                </div>
                <div className="text-xs font-mono text-on-surface-variant mt-0.5">
                  Version {appVersion}
                </div>
                {settings.profile.dlNo && (
                  <div className="text-xs font-mono text-on-surface-variant">
                    DL: {settings.profile.dlNo}
                  </div>
                )}
                {settings.profile.gstin && (
                  <div className="text-xs font-mono text-on-surface-variant">
                    GSTIN: {settings.profile.gstin}
                  </div>
                )}
              </div>
            </div>

            <div className="p-3 rounded-lg bg-white border border-slate-200 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-on-surface flex items-center gap-1.5">
                  {isOnline ? (
                    <Wifi className="w-3.5 h-3.5 text-status-emerald" />
                  ) : (
                    <WifiOff className="w-3.5 h-3.5 text-status-amber" />
                  )}
                  Terminal Mode
                </span>
                <StatusBadge
                  variant={isOnline ? 'in-stock' : 'near-expiry'}
                  showDot
                  label={isOnline ? 'Online + Local DB' : 'Offline Local DB'}
                />
              </div>
              <p className="text-[11px] text-on-surface-variant leading-relaxed">
                Fresh installation starts with empty stock, customers, and bills. Default User ID & Password are{' '}
                <strong className="font-mono">0000 / 0000</strong>.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-white border border-slate-200 space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-primary" />
              <span>First-Time Setup</span>
            </div>
            <p className="text-xs text-on-surface-variant leading-relaxed">
              Sign in with <span className="font-mono font-bold text-on-surface">0000 / 0000</span> or{' '}
              <strong>Guest Mode</strong>, then configure your Pharmacy Name, DL/GSTIN, Email, and new User ID & Password in{' '}
              <strong>Settings (F10)</strong>.
            </p>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="lg:col-span-7 p-6 lg:p-8 flex flex-col justify-center">
          <div className="mb-5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-primary-fixed text-on-primary-fixed text-[11px] font-mono font-bold mb-2">
              <Lock className="w-3 h-3" />
              <span>OPERATOR AUTHENTICATION</span>
            </div>
            <h1 className="text-2xl font-bold text-on-surface">Sign in to Pharmacy Bills</h1>
            <p className="text-xs text-on-surface-variant mt-1">
              Sign in with User ID (<span className="font-mono">0000</span>), Email, or continue as Guest.
            </p>
          </div>

          <div className="mb-5">
            <Tabs
              activeId={authMethod}
              onChange={handleMethodChange}
              items={[
                { id: 'USER_ID', label: 'User ID Login' },
                { id: 'EMAIL', label: 'Email Login' },
              ]}
            />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {authMethod === 'EMAIL' ? (
              <Input
                label="Operator Email Address"
                type="email"
                autoComplete="username"
                placeholder="Enter registered operator email"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                leftIcon={<Mail className="w-4 h-4 text-primary" />}
                autoFocus
              />
            ) : (
              <Input
                label="Operator User ID"
                type="text"
                autoComplete="username"
                placeholder={hasOnlyDefaultZeroUser ? 'Default: 0000' : 'Enter your User ID'}
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                leftIcon={<BadgeCheck className="w-4 h-4 text-primary" />}
                className="font-mono uppercase placeholder:normal-case"
                autoFocus
              />
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-7">
                <Input
                  label="PIN / Password"
                  type={showSecret ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder={hasOnlyDefaultZeroUser ? 'Default: 0000' : 'Enter PIN or Password'}
                  value={secret}
                  onChange={(e) => setSecret(e.target.value)}
                  leftIcon={<KeyRound className="w-4 h-4 text-primary" />}
                  className="font-mono"
                  rightAdornment={
                    <button
                      type="button"
                      onClick={() => setShowSecret((s) => !s)}
                      className="text-on-surface-variant hover:text-on-surface p-1"
                      aria-label={showSecret ? 'Hide PIN' : 'Show PIN'}
                    >
                      {showSecret ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  }
                />
              </div>

              <div className="sm:col-span-5">
                <Input
                  label="Counter Terminal"
                  type="text"
                  value={counterId}
                  onChange={(e) => setCounterId(e.target.value.toUpperCase())}
                  leftIcon={<Monitor className="w-4 h-4 text-secondary" />}
                  className="font-mono"
                />
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-status-crimson-bg border border-red-200 text-xs font-semibold text-status-crimson-text"
              >
                {errorMsg}
              </div>
            )}

            <div className="space-y-2.5">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                className="w-full"
                shortcut="Enter"
                disabled={submitting}
              >
                {submitting
                  ? 'Authenticating…'
                  : `Sign In with ${authMethod === 'EMAIL' ? 'Email' : 'User ID'}`}
              </Button>

              <Button
                type="button"
                variant="secondary"
                size="md"
                className="w-full"
                icon={<UserRound className="w-4 h-4 text-secondary" />}
                onClick={handleGuestLogin}
                disabled={submitting}
              >
                Continue as Guest (Counter Quick Access)
              </Button>
            </div>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-on-surface-variant">
            <span>Add users and manage User IDs &amp; Passwords in Settings → Authentications &amp; Security.</span>
            <span className="font-mono">Counter: {counterId}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
