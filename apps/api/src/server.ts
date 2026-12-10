import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { buildApp } from './app.js';
import { PrismaSyncStore } from './prismaSyncStore.js';

function loadLocalEnvFiles(): void {
  if (typeof process.loadEnvFile !== 'function') return;
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(dir, '../../../.env'),
    path.resolve(dir, '../../../.env.local'),
    path.resolve(dir, '../.env'),
    path.resolve(dir, '../.env.local'),
  ];
  for (const envPath of candidates) {
    if (fs.existsSync(envPath)) {
      process.loadEnvFile(envPath);
    }
  }
}

loadLocalEnvFiles();

const port = Number(process.env.PORT ?? 4000);
const host = process.env.HOST ?? '0.0.0.0';

const corsOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:5173,http://localhost:4173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

let prisma: PrismaClient | null = null;
let store: PrismaSyncStore | undefined;

if (process.env.DATABASE_URL) {
  prisma = new PrismaClient();
  await prisma.$connect();
  store = new PrismaSyncStore(prisma);
}

const app = await buildApp({
  corsOrigin: corsOrigins.length === 1 ? corsOrigins[0] : (corsOrigins as unknown as string),
  store,
});

const shutdown = async () => {
  await app.close();
  if (prisma) await prisma.$disconnect();
};

process.once('SIGINT', () => void shutdown().finally(() => process.exit(0)));
process.once('SIGTERM', () => void shutdown().finally(() => process.exit(0)));

await app.listen({ port, host });
console.log(
  `MedPulse Sync API listening on http://${host}:${port} (${
    store ? 'Neon PostgreSQL connected' : 'in-memory store'
  })`
);
