import { create } from 'zustand';
import type { UserRole } from '@medpulse/shared';
import { db } from '../db/dexie';
import { getSettings } from '../db/repositories/posRepository';
import { getConfiguredApiBaseUrl } from '../sync/SyncService';

export type AuthMethod = 'EMAIL' | 'USER_ID' | 'GUEST';

export interface AuthSession {
  userId: string;
  userCode: string;
  email: string;
  name: string;
  role: UserRole;
  counterId: string;
  authMethod: AuthMethod;
  isGuest?: boolean;
  token?: string;
  loggedInAt: string;
}

const SESSION_STORAGE_KEY = 'medpulse_auth_session_v1';

function readStoredSession(): AuthSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (!parsed?.userId || !parsed?.role) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStoredSession(session: AuthSession | null): void {
  if (typeof window === 'undefined') return;
  if (!session) {
    window.localStorage.removeItem(SESSION_STORAGE_KEY);
  } else {
    window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
  }
}

export interface LoginInput {
  method: AuthMethod;
  identifier: string;
  secret: string;
  counterId?: string;
}

interface AuthState {
  session: AuthSession | null;
  loginWithCredentials: (input: LoginInput) => Promise<AuthSession>;
  loginAsGuest: (counterId?: string) => Promise<AuthSession>;
  updateSessionCredentials: (patch: {
    userCode?: string;
    email?: string;
    name?: string;
  }) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: readStoredSession(),

  loginWithCredentials: async ({ method, identifier, secret, counterId }) => {
    const cleanId = identifier.trim();
    const cleanSecret = secret.trim();

    if (!cleanId) {
      throw new Error(
        method === 'EMAIL' ? 'Please enter your email address.' : 'Please enter your User ID.'
      );
    }
    if (!cleanSecret) {
      throw new Error('Please enter your PIN / Password.');
    }

    const settings = await getSettings();
    const normalized = cleanId.toLowerCase();

    const matchedUser = settings.users.find((u) => {
      if (method === 'EMAIL') {
        return (u.email ?? '').toLowerCase() === normalized;
      }
      return (
        (u.userCode ?? '').toLowerCase() === normalized ||
        u.id.toLowerCase() === normalized
      );
    });

    if (!matchedUser) {
      throw new Error(
        method === 'EMAIL'
          ? 'No active operator found for that email address.'
          : 'No active operator found for that User ID.'
      );
    }

    if (!matchedUser.isActive) {
      throw new Error('This operator account is disabled. Contact the pharmacy Owner.');
    }

    if (matchedUser.pin !== cleanSecret) {
      throw new Error('Incorrect PIN / Password. Please try again.');
    }

    const resolvedCounter = counterId?.trim() || settings.counterId || 'COUNTER-01';

    // Update activeUser and counterId locally (works 100% offline)
    await db.settings.put({
      ...settings,
      counterId: resolvedCounter,
      activeUser: {
        id: matchedUser.id,
        name: matchedUser.name,
        role: matchedUser.role,
      },
      updatedAt: new Date().toISOString(),
    });

    // Optional online JWT exchange when sync server is configured & reachable
    let token: string | undefined;
    const apiBase = getConfiguredApiBaseUrl();
    if (apiBase && (typeof navigator === 'undefined' || navigator.onLine)) {
      try {
        const res = await fetch(`${apiBase}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            pharmacyId: settings.pharmacyId,
            userId: matchedUser.id,
            email: matchedUser.email,
            identifier: cleanId,
            pin: cleanSecret,
            role: matchedUser.role,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { token?: string };
          token = data.token;
        }
      } catch {
        // Offline / sync server unreachable -> continue with offline local session
      }
    }

    const session: AuthSession = {
      userId: matchedUser.id,
      userCode: matchedUser.userCode ?? matchedUser.id.toUpperCase(),
      email: matchedUser.email ?? `${matchedUser.id}@medpulse.in`,
      name: matchedUser.name,
      role: matchedUser.role,
      counterId: resolvedCounter,
      authMethod: method,
      token,
      loggedInAt: new Date().toISOString(),
    };

    writeStoredSession(session);
    set({ session });
    return session;
  },

  loginAsGuest: async (counterId) => {
    const settings = await getSettings();
    const resolvedCounter = counterId?.trim() || settings.counterId || 'COUNTER-01';

    await db.settings.put({
      ...settings,
      counterId: resolvedCounter,
      activeUser: {
        id: 'guest-operator',
        name: 'Guest Operator',
        role: 'CASHIER',
      },
      updatedAt: new Date().toISOString(),
    });

    const session: AuthSession = {
      userId: 'guest-operator',
      userCode: 'GUEST',
      email: 'guest@local',
      name: 'Guest Operator',
      role: 'CASHIER',
      counterId: resolvedCounter,
      authMethod: 'GUEST',
      isGuest: true,
      loggedInAt: new Date().toISOString(),
    };
    writeStoredSession(session);
    set({ session });
    return session;
  },

  updateSessionCredentials: (patch) =>
    set((s) => {
      if (!s.session) return s;
      const updated = { ...s.session, ...patch };
      writeStoredSession(updated);
      return { session: updated };
    }),

  logout: () => {
    writeStoredSession(null);
    set({ session: null });
  },
}));
