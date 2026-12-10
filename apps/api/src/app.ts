import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import { z } from 'zod';
import { syncPushRequestSchema } from '@medpulse/shared';
import { InMemorySyncStore, type SyncStore } from './syncStore.js';

export interface BuildAppOptions {
  jwtSecret?: string;
  corsOrigin?: string | string[];
  store?: SyncStore;
}

const loginSchema = z.object({
  pharmacyId: z.string().min(1),
  userId: z.string().min(1).optional(),
  email: z.string().email().optional(),
  identifier: z.string().min(1).optional(),
  pin: z.string().min(1),
  role: z.enum(['OWNER', 'PHARMACIST', 'CASHIER']).default('PHARMACIST'),
});

export async function buildApp(options: BuildAppOptions = {}) {
  const app = Fastify({ logger: false });
  const store: SyncStore = options.store ?? new InMemorySyncStore();

  await app.register(cors, {
    origin: options.corsOrigin ?? true,
  });

  await app.register(jwt, {
    secret: options.jwtSecret ?? process.env.JWT_SECRET ?? 'medpulse-dev-secret-change-in-prod',
  });

  app.get('/health', async () => ({
    ok: true,
    service: 'medpulse-sync-api',
    storage: store.kind ?? 'in-memory',
  }));

  app.post('/auth/login', async (request, reply) => {
    const parsed = loginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid credentials payload' });
    }
    const resolvedUserId =
      parsed.data.userId ?? parsed.data.email ?? parsed.data.identifier;
    if (!resolvedUserId) {
      return reply.status(400).send({ error: 'userId, email, or identifier is required' });
    }
    await store.ensureTenant?.(parsed.data.pharmacyId);
    const token = app.jwt.sign({
      pharmacyId: parsed.data.pharmacyId,
      userId: resolvedUserId,
      email: parsed.data.email,
      role: parsed.data.role,
    });
    return { token };
  });

  app.get('/sync/pull', async (request, reply) => {
    try {
      await request.jwtVerify();
    } catch {
      return reply.status(401).send({ error: 'Unauthorized' });
    }
    const claims = request.user as { pharmacyId: string };
    const cursorRaw = Number((request.query as { cursor?: string }).cursor ?? '0');
    const cursor = Number.isFinite(cursorRaw) && cursorRaw >= 0 ? cursorRaw : 0;

    return store.pullEvents(claims.pharmacyId, cursor);
  });

  app.post('/sync/push', async (request, reply) => {
    try {
      await request.jwtVerify();
    } catch {
      return reply.status(401).send({ error: 'Unauthorized' });
    }
    const claims = request.user as { pharmacyId: string };
    const parsed = syncPushRequestSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: parsed.error.flatten() });
    }

    return store.pushEvents(
      claims.pharmacyId,
      parsed.data.counterId,
      parsed.data.events
    );
  });

  app.get('/backup/export', async (request, reply) => {
    try {
      await request.jwtVerify();
    } catch {
      return reply.status(401).send({ error: 'Unauthorized' });
    }
    const claims = request.user as { pharmacyId: string };
    return store.exportTenantData(claims.pharmacyId);
  });

  return app;
}
