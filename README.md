# Pharmacy Bills v1.0.4

**Author:** Dipanjan Baidya · **Version:** 1.0.4

Offline-first Indian retail pharmacy POS, GST billing engine, FEFO stock ledger, customer dues, expenses, analytics, multi-format print preview (`80 mm Thermal`, `A5 Landscape`, `A4 Portrait`), Tauri v2 (Rust) Windows installer with auto-updater (`tauri-plugin-updater`), and Neon PostgreSQL sync API.

## Project Structure

```text
├── backup 0.01/                 # Full source snapshot prior to v1.0.0 Pharmacy Bills desktop release
├── package.json                 # npm workspaces root
├── docker-compose.yml           # Optional local PostgreSQL for self-hosted API dev
├── .env.example                 # Neon PostgreSQL + API + Frontend env template
├── packages/
│   └── shared/                  # computeInvoice() integer-paise engine, amountInWords, Zod schemas, InvoiceViewModel
└── apps/
    ├── web/                     # React 18 + TypeScript + Vite + Tailwind + Dexie PWA
    │   └── src-tauri/           # Rust (Tauri v2) desktop backend, integer-paise verifier, updater, WiX MSI Windows installer
    └── api/                     # Fastify + Prisma + Neon PostgreSQL sync API
```

## Quick Start (Fresh Empty Database)

* Default Login: User ID `0000`, PIN/Password `0000` (or **Continue as Guest**).
* Add users and change User IDs & Passwords anytime in **Settings (`F10`) → Authentications & Security**.
* Fresh installs start with **zero** demo medicines, customers, or bills.

```bash
npm install
npm run build -w packages/shared
npm run dev:web
```

## Connecting Neon Online PostgreSQL (Later)

1. Create a free PostgreSQL database at https://neon.tech.
2. Copy `.env.example` to `.env` (and `apps/api/.env`) and paste your Neon `DATABASE_URL` (pooled) and `DIRECT_URL` (direct) with `?sslmode=require`.
3. Push the Prisma schema and start the Sync API:
   ```bash
   npm run prisma:generate -w apps/api
   npx prisma db push --schema=apps/api/prisma/schema.prisma
   npm run dev:api
   ```
4. In **Pharmacy Bills → Settings (`F10`) → Backup, Scanner & Sync**, enter your Sync API URL and click **Save & Test Sync**.

## Building the Windows Installer (`.msi`) & Updater Signature

```powershell
powershell -ExecutionPolicy Bypass -File scripts/build-windows-installer.ps1
```

Installer output:
* `apps/web/src-tauri/target/release/bundle/msi/Pharmacy Bills_1.0.4_x64_en-US.msi`
* `apps/web/src-tauri/target/release/bundle/msi/Pharmacy Bills_1.0.4_x64_en-US.msi.sig`
* `apps/web/src-tauri/target/release/pharmacy_bills.exe`

## Future App Updates (`tauri-plugin-updater`)

* Public key is embedded in `apps/web/src-tauri/tauri.conf.json`.
* Signing private key is stored locally at `apps/web/src-tauri/.tauri-updater.key` (git-ignored; keep secret!).
* When releasing a new version (`1.0.4`), update `version` in `apps/web/src-tauri/tauri.conf.json`, run `npm run version:sync` to sync `Cargo.toml` and all `package.json` files, commit, and push a `vX.Y.Z` tag (or run `scripts/build-windows-installer.ps1` locally). GitHub Actions automatically builds and publishes `.msi`, `.msi.sig`, and `latest.json` to GitHub Releases.

## Tests & Verification

```bash
npm run typecheck
npm test
cargo test --manifest-path apps/web/src-tauri/Cargo.toml
npm run build
npm run test:e2e
```
