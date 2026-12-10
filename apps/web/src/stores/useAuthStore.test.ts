import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db/dexie';
import { ensureDatabaseSeeded } from '../db/seed';
import { useAuthStore } from './useAuthStore';

describe('useAuthStore (Fresh 0000/0000, Email, User ID & Guest)', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    useAuthStore.getState().logout();
    await db.delete();
    await db.open();
    await ensureDatabaseSeeded();
  });

  it('starts fresh with only default 0000 / 0000 operator and empty stock/customers', async () => {
    expect(await db.items.count()).toBe(0);
    expect(await db.customers.count()).toBe(0);
    expect(await db.expenses.count()).toBe(0);

    const session = await useAuthStore.getState().loginWithCredentials({
      method: 'USER_ID',
      identifier: '0000',
      secret: '0000',
    });

    expect(session.userCode).toBe('0000');
    expect(session.role).toBe('OWNER');
  });

  it('supports updating operator Email & User ID and authenticating with Email', async () => {
    const settings = (await db.settings.get('default'))!;
    settings.users[0] = {
      ...settings.users[0]!,
      userCode: 'ADMIN-1',
      email: 'owner@pharmacybills.in',
      pin: '5678',
    };
    await db.settings.put(settings);

    const session = await useAuthStore.getState().loginWithCredentials({
      method: 'EMAIL',
      identifier: 'owner@pharmacybills.in',
      secret: '5678',
      counterId: 'COUNTER-02',
    });

    expect(session.authMethod).toBe('EMAIL');
    expect(session.userCode).toBe('ADMIN-1');
    expect(session.counterId).toBe('COUNTER-02');
  });

  it('supports Guest mode and logout', async () => {
    const guest = await useAuthStore.getState().loginAsGuest('COUNTER-03');
    expect(guest.isGuest).toBe(true);
    expect(guest.authMethod).toBe('GUEST');
    expect(guest.counterId).toBe('COUNTER-03');

    useAuthStore.getState().logout();
    expect(useAuthStore.getState().session).toBeNull();
  });

  it('rejects wrong PIN or unknown identifier', async () => {
    await expect(
      useAuthStore.getState().loginWithCredentials({
        method: 'USER_ID',
        identifier: '0000',
        secret: '9999',
      })
    ).rejects.toThrow(/Incorrect PIN/);

    await expect(
      useAuthStore.getState().loginWithCredentials({
        method: 'USER_ID',
        identifier: 'UNKNOWN-99',
        secret: '0000',
      })
    ).rejects.toThrow(/No active operator/);
  });
});
