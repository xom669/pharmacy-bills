# Data Storage Audit (v1.0.4)

## Current Storage Locations

All business data in **Pharmacy Bills** is currently stored inside the browser/WebView2 storage engine:

1. **IndexedDB (`medpulse_pos_db` via Dexie in `apps/web/src/db/dexie.ts`)**
   - `items` (products/medicines)
   - `batches` (batch numbers, expiry dates, PTR, MRP)
   - `stockMovements` (opening, purchase, sale, return, adjustment ledger)
   - `customers` & `customerLedger` (dues and credit/payment history)
   - `invoices` & `invoiceReturns`
   - `heldBills`, `scheduleHRegister`, `expenses`, `dailyStockSnapshots`
   - `settings`, `syncOutbox`, `syncConflicts`, `meta`

2. **`localStorage`**
   - `medpulse_theme` (light/dark theme)
   - `pharmacy_bills_author_socials` (developer social IDs shown in About)
   - `pharmacy_bills_api_url` (optional Sync API endpoint)
   - `medpulse_auth_session` (active signed-in operator session)

## Risk of Data Loss

Because IndexedDB and `localStorage` live inside WebView2's browser profile folder rather than an explicit database file managed by Rust:

- **Uninstalling** the app or clearing WebView2 browsing/site data can permanently wipe all products, stock, and invoices.
- **Profile corruption or changing the app `identifier`** (`in.dipanjanbaidya.pharmacybills`) breaks access to existing IndexedDB data.
- **No automatic file-level backups** exist on disk yet.

## Interim Safeguard (v1.0.4)

Until the full migration to a local SQLite database in the OS app data directory (planned for **v1.1.0**):

1. **Manual backup:** Use **Settings → Backup, Scanner & Sync → Export Full Backup (.json)** regularly to save a complete JSON snapshot of all IndexedDB tables and preferences via the native Tauri save dialog.
2. **Automatic pre-update backup:** Before any in-app update installs, Pharmacy Bills checks that no POS bill is active in the cart, automatically saves a timestamped JSON snapshot to `Documents\PharmacyBills\backups\` (keeping the latest 10), and **cancels the update** if writing that backup fails.

## Minimal Tauri Permissions Added

- `dialog:allow-open`, `dialog:allow-save` — let the user pick a backup `.json` file via native OS dialogs.
- `fs:allow-read-text-file`, `fs:allow-write-text-file`, `fs:allow-mkdir`, `fs:allow-read-dir`, `fs:allow-remove` — read/write user-selected dialog files and manage automatic pre-update backups strictly inside the scoped `$DOCUMENT/PharmacyBills/**` folder (`fs:scope`).
