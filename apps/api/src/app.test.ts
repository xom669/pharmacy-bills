import { describe, expect, it } from 'vitest';
import { buildApp } from './app.js';

describe('Sync API', () => {
  it('enforces tenant isolation, idempotent push, and delta cursor pull', async () => {
    const app = await buildApp({ jwtSecret: 'test-secret' });

    // Unauthenticated rejected
    const unauth = await app.inject({ method: 'GET', url: '/sync/pull?cursor=0' });
    expect(unauth.statusCode).toBe(401);

    // Login tenant A & tenant B
    const loginA = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { pharmacyId: 'pharm-A', userId: 'u1', pin: '1111', role: 'OWNER' },
    });
    const tokenA = (loginA.json() as { token: string }).token;

    const loginB = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { pharmacyId: 'pharm-B', userId: 'u2', pin: '2222', role: 'OWNER' },
    });
    const tokenB = (loginB.json() as { token: string }).token;

    const eventPayload = {
      id: 'ev-1',
      idempotencyKey: 'INVOICE:inv-1:k1',
      entityType: 'INVOICE',
      entityId: 'inv-1',
      payload: { invoiceNo: '01/12/26-06/00-PM-00001', counterId: 'COUNTER-01' },
      createdAt: '2026-12-01T12:30:00.000Z',
    };

    // Push once
    const push1 = await app.inject({
      method: 'POST',
      url: '/sync/push',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { counterId: 'COUNTER-01', events: [eventPayload] },
    });
    expect(push1.statusCode).toBe(200);
    expect((push1.json() as { latestCursor: number }).latestCursor).toBe(1);

    // Push duplicate idempotencyKey -> cursor does not advance, accepted cleanly
    const push2 = await app.inject({
      method: 'POST',
      url: '/sync/push',
      headers: { authorization: `Bearer ${tokenA}` },
      payload: { counterId: 'COUNTER-01', events: [eventPayload] },
    });
    expect(push2.statusCode).toBe(200);
    expect((push2.json() as { latestCursor: number }).latestCursor).toBe(1);

    // Pull for tenant A returns 1 event
    const pullA = await app.inject({
      method: 'GET',
      url: '/sync/pull?cursor=0',
      headers: { authorization: `Bearer ${tokenA}` },
    });
    expect((pullA.json() as { events: unknown[] }).events.length).toBe(1);

    // Pull for tenant B returns 0 events (tenant isolated)
    const pullB = await app.inject({
      method: 'GET',
      url: '/sync/pull?cursor=0',
      headers: { authorization: `Bearer ${tokenB}` },
    });
    expect((pullB.json() as { events: unknown[] }).events.length).toBe(0);
  });
});
