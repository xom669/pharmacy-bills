import { buildApp } from './app.js';

const port = Number(process.env.PORT ?? 4000);
const host = process.env.HOST ?? '0.0.0.0';

const corsOrigins = (process.env.CORS_ORIGIN ?? 'http://localhost:5173,http://localhost:4173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const app = await buildApp({
  corsOrigin: corsOrigins.length === 1 ? corsOrigins[0] : (corsOrigins as unknown as string),
});

await app.listen({ port, host });
console.log(`MedPulse Sync API listening on http://${host}:${port}`);
