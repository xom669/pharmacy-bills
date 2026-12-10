# Pharmacy Bills (MedPulse POS v1.0.1) — Complete Codebase Map, System Workflow & Module Architecture

**Generated for workspace:** `d:\PHARMACY~Software`  
**Stack:** React 18 · TypeScript · Vite PWA · Tailwind CSS · Zustand · Dexie (IndexedDB) · Tauri v2 (Rust) · Fastify · Prisma · PostgreSQL (Neon-ready)

---

## 1. Complete Source & Configuration File Paths

> Note: `backup 0.01/`, `node_modules/`, `dist/`, `target/`, `gen/`, and `test-results/` are excluded from the active source tree below.

### 1.1 Root Workspace & Build Tooling
| Role | File Path |
| :--- | :--- |
| Root workspace manifest & scripts | `D:\PHARMACY~Software\package.json` |
| Base TypeScript configuration | `D:\PHARMACY~Software\tsconfig.base.json` |
| Environment variable template | `D:\PHARMACY~Software\.env.example` |
| Local PostgreSQL Docker setup | `D:\PHARMACY~Software\docker-compose.yml` |
| Project README | `D:\PHARMACY~Software\README.md` |
| Signed Windows MSI build script | `D:\PHARMACY~Software\scripts\build-windows-installer.ps1` |

### 1.2 Shared Domain & Calculation Package (`packages/shared`)
| Role | File Path |
| :--- | :--- |
| Package manifest & TS config | `D:\PHARMACY~Software\packages\shared\package.json` |
| | `D:\PHARMACY~Software\packages\shared\tsconfig.json` |
| | `D:\PHARMACY~Software\packages\shared\vitest.config.ts` |
| Barrel export | `D:\PHARMACY~Software\packages\shared\src\index.ts` |
| Domain models & union types | `D:\PHARMACY~Software\packages\shared\src\types\domain.ts` |
| Zod validation schemas | `D:\PHARMACY~Software\packages\shared\src\schemas\validation.ts` |
| Integer-paise GST billing engine | `D:\PHARMACY~Software\packages\shared\src\billing\computeInvoice.ts` |
| Billing engine unit tests | `D:\PHARMACY~Software\packages\shared\src\billing\computeInvoice.test.ts` |
| Invoice numbering & sanitization | `D:\PHARMACY~Software\packages\shared\src\billing\invoiceNumber.ts` |
| INR formatting & Lakh/Crore words | `D:\PHARMACY~Software\packages\shared\src\billing\amountInWords.ts` |
| Print view-model builder | `D:\PHARMACY~Software\packages\shared\src\print\buildInvoiceViewModel.ts` |
| Print view-model tests | `D:\PHARMACY~Software\packages\shared\src\print\buildInvoiceViewModel.test.ts` |

### 1.3 Frontend Application (`apps/web`)
| Role | File Path |
| :--- | :--- |
| Package, Vite PWA, Tailwind, TS & test configs | `D:\PHARMACY~Software\apps\web\package.json` |
| | `D:\PHARMACY~Software\apps\web\index.html` |
| | `D:\PHARMACY~Software\apps\web\vite.config.ts` |
| | `D:\PHARMACY~Software\apps\web\vitest.config.ts` |
| | `D:\PHARMACY~Software\apps\web\playwright.config.ts` |
| | `D:\PHARMACY~Software\apps\web\tailwind.config.ts` |
| | `D:\PHARMACY~Software\apps\web\postcss.config.js` |
| | `D:\PHARMACY~Software\apps\web\tsconfig.json` |
| Entry, Router, & Design Tokens | `D:\PHARMACY~Software\apps\web\src\main.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\App.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\styles\tokens.css` |
| **Local Database (Dexie / IndexedDB)** | `D:\PHARMACY~Software\apps\web\src\db\dexie.ts` |
| | `D:\PHARMACY~Software\apps\web\src\db\defaults.ts` |
| | `D:\PHARMACY~Software\apps\web\src\db\seed.ts` |
| | `D:\PHARMACY~Software\apps\web\src\db\repositories\inventoryHelpers.ts` |
| | `D:\PHARMACY~Software\apps\web\src\db\repositories\posRepository.ts` |
| | `D:\PHARMACY~Software\apps\web\src\db\repositories\posRepository.test.ts` |
| **State Stores (Zustand)** | `D:\PHARMACY~Software\apps\web\src\stores\useAuthStore.ts` |
| | `D:\PHARMACY~Software\apps\web\src\stores\useAuthStore.test.ts` |
| | `D:\PHARMACY~Software\apps\web\src\stores\usePosStore.ts` |
| | `D:\PHARMACY~Software\apps\web\src\stores\useSyncStore.ts` |
| | `D:\PHARMACY~Software\apps\web\src\stores\useToastStore.ts` |
| **Sync, Shortcuts & Desktop Updater** | `D:\PHARMACY~Software\apps\web\src\sync\SyncService.ts` |
| | `D:\PHARMACY~Software\apps\web\src\shortcuts\useGlobalShortcuts.ts` |
| | `D:\PHARMACY~Software\apps\web\src\utils\updater.ts` |
| **Layout & Design System UI** | `D:\PHARMACY~Software\apps\web\src\components\layout\AppShell.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\layout\Sidebar.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\layout\TopBar.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\ui\index.ts` |
| | `D:\PHARMACY~Software\apps\web\src\components\ui\BrandLogo.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\ui\Button.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\ui\Chip.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\ui\DataGrid.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\ui\HelpOverlay.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\ui\Input.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\ui\Modal.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\ui\ShortcutBadge.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\ui\StatusBadge.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\ui\SummaryCard.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\ui\Tabs.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\ui\Toast.tsx` |
| **Print Engine** | `D:\PHARMACY~Software\apps\web\src\components\print\PrintPreviewModal.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\print\ThermalReceipt.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\print\A5Invoice.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\print\A4Invoice.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\components\print\useQrDataUrl.ts` |
| | `D:\PHARMACY~Software\apps\web\src\components\print\printIframe.ts` |
| **Feature Modules (Pages & Modals)** | `D:\PHARMACY~Software\apps\web\src\features\auth\LoginPage.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\features\pos\PosPage.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\features\pos\HoldRecallModal.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\features\pos\CustomChargeModal.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\features\pos\InvoiceHistoryReturnModal.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\features\stock\StockPage.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\features\dues\DuesPage.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\features\expenses\ExpensesPage.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\features\reports\ReportsPage.tsx` |
| | `D:\PHARMACY~Software\apps\web\src\features\settings\SettingsPage.tsx` |
| **Tests** | `D:\PHARMACY~Software\apps\web\src\testSetup.ts` |
| | `D:\PHARMACY~Software\apps\web\e2e\pos.spec.ts` |

### 1.4 Tauri v2 Rust Desktop Layer (`apps/web/src-tauri`)
| Role | File Path |
| :--- | :--- |
| Tauri configuration & updater pubkey | `D:\PHARMACY~Software\apps\web\src-tauri\tauri.conf.json` |
| Tauri capabilities & permissions | `D:\PHARMACY~Software\apps\web\src-tauri\capabilities\default.json` |
| Cargo crate manifest & lockfile | `D:\PHARMACY~Software\apps\web\src-tauri\Cargo.toml` |
| | `D:\PHARMACY~Software\apps\web\src-tauri\Cargo.lock` |
| Build script | `D:\PHARMACY~Software\apps\web\src-tauri\build.rs` |
| Windows binary entrypoint | `D:\PHARMACY~Software\apps\web\src-tauri\src\main.rs` |
| Tauri runtime, IPC commands & plugins | `D:\PHARMACY~Software\apps\web\src-tauri\src\lib.rs` |
| Rust integer-paise billing verifier | `D:\PHARMACY~Software\apps\web\src-tauri\src\billing.rs` |

### 1.5 Sync API & Database Schema (`apps/api`)
| Role | File Path |
| :--- | :--- |
| Package, TS & Vitest configs | `D:\PHARMACY~Software\apps\api\package.json` |
| | `D:\PHARMACY~Software\apps\api\tsconfig.json` |
| | `D:\PHARMACY~Software\apps\api\vitest.config.ts` |
| Prisma PostgreSQL / Neon schema | `D:\PHARMACY~Software\apps\api\prisma\schema.prisma` |
| Fastify HTTP server bootstrap | `D:\PHARMACY~Software\apps\api\src\server.ts` |
| Fastify app, JWT auth & sync routes | `D:\PHARMACY~Software\apps\api\src\app.ts` |
| SyncStore interface & LWW/idempotent store | `D:\PHARMACY~Software\apps\api\src\syncStore.ts` |
| API unit & integration tests | `D:\PHARMACY~Software\apps\api\src\app.test.ts` |

---

## 2. Total System Workflow Flowcharts

### 2.1 End-to-End System Architecture & Runtime Flow

```mermaid
flowchart TD
    Boot["App Launch (Browser PWA or Tauri v2 Desktop Shell)"] --> Seed["ensureDatabaseSeeded() in db/seed.ts"]
    Seed -->|"Creates default Settings (0000/0000) if missing"| Dexie[("Dexie IndexedDB: medpulse_pos_db")]
    Seed --> InitSync["Startup Sync Pull (syncService.pullDelta)"]
    InitSync --> AuthCheck{"useAuthStore.session exists?"}

    AuthCheck -->|"No"| Login["LoginPage (/login): User ID, Email, or Guest"]
    Login -->|"Validates against local settings.users"| AuthStore["useAuthStore: Save session in localStorage"]
    Login -.->|"Optional if API URL configured & online"| ApiAuth["POST /auth/login -> JWT"]
    AuthStore --> AppShell

    AuthCheck -->|"Yes"| AppShell["AppShell: Sidebar + TopBar + Global Shortcuts (F1-F10)"]

    AppShell --> POS["PosPage (/ - F1): Billing & Returns"]
    AppShell --> Stock["StockPage (/stock - F3): Inventory & FEFO Batches"]
    AppShell --> Dues["DuesPage (/dues - F4): Customer Credit Ledger"]
    AppShell --> Reports["ReportsPage (/reports - F5): Profit, GST & Stock Day"]
    AppShell --> Expenses["ExpensesPage (/expenses - F6): Shop Expenses"]
    AppShell --> Settings["SettingsPage (/settings - F10): Config, Backup, Updater"]

    POS --> SharedEngine["@medpulse/shared: computeInvoice() + amountInWords()"]
    SharedEngine --> Repo["posRepository.ts: Atomic Dexie Transactions"]
    Stock --> Repo
    Dues --> Repo
    Expenses --> Repo
    Settings --> Repo

    Repo -->|"1. Persist Domain Records & Append-Only Ledgers"| Dexie
    Repo -->|"2. Enqueue Idempotent Events"| Outbox[("Dexie Table: syncOutbox")]

    POS -->|"Open Print Modal (F8/F9/Shift+F9/Ctrl+P)"| ViewModel["buildInvoiceViewModel() + useQrDataUrl()"]
    Dues -->|"Payment Receipt"| ViewModel
    ViewModel --> PrintModal["PrintPreviewModal: Thermal 80mm / A5 / A4"]
    PrintModal --> IframePrint["printViaIsolatedIframe(): Clone CSS + @page rules -> window.print()"]

    Outbox -->|"60s Timer / window online / After Save"| SyncSvc["HttpSyncService (SyncService.ts)"]
    SyncSvc -->|"POST /sync/push & GET /sync/pull (JWT)"| Fastify["Fastify Sync API (apps/api/src/app.ts)"]
    Fastify --> SyncStore["SyncStore: Idempotency + Immutable Invoice + LWW Check"]
    SyncStore -.->|"Target Schema"| NeonDB[("PostgreSQL / Neon (prisma/schema.prisma)")]

    Settings -->|"Desktop Auto-Update Check"| Updater["utils/updater.ts -> tauri-plugin-updater (Rust)"]
    Updater -->|"Signed MSI Verification"| Releases["GitHub Releases latest.json"]
```

---

### 2.2 POS Billing, FEFO Stock, GST & Save Transaction Flow

```mermaid
flowchart TD
    Start(["Operator on PosPage (F1)"]) --> Scan["Press F2 -> Type Medicine/Salt or Scan Barcode"]
    Scan --> Search["Filter Active Items + sortBatchesFEFO()"]
    Search --> BatchPick{"Non-expired stock > 0?"}
    BatchPick -->|"No"| BlockToast["Toast Error: Expired / Out of Stock Blocked"]
    BatchPick -->|"Yes (Earliest non-expired batch)"| AddLine["usePosStore.addItemBatchLine(): Cap Discount by Role"]

    AddLine --> EditCart["Adjust Qty, Toggle Strip/Loose, Switch Batch, or Discount Mode"]
    EditCart -->|"Ins"| CustomCharge["CustomChargeModal: Non-inventory service line"]
    EditCart -->|"F7"| HoldRecall["HoldRecallModal: Park/Resume in db.heldBills"]
    EditCart --> LiveCalc["computeInvoice(): Pure Integer-Paise Calculation"]

    LiveCalc -->|"Tax-Inclusive MRP Back-Calc"| GST["taxable = round(lineNet * 10000 / (10000 + gstBps))"]
    GST --> SlabAgg["Aggregate GST Slabs -> CGST+SGST or IGST -> Round to Nearest Rupee"]

    SlabAgg --> SaveAction{"Save Triggered? (F8 Thermal / F9 A4 / Shift+F9 A5)"}
    SaveAction --> ValidCheck{"Validations Pass?"}
    ValidCheck -->|"Empty Cart / Bad Split / Missing Rx-H Doctor or Patient / Walk-in Credit"| ErrToast["Show Validation Error Toast"]
    ValidCheck -->|"Pass"| TxStart["saveInvoiceTransaction() (Dexie RW Transaction)"]

    TxStart --> StockVerify["Re-check Stock Availability (unless allowNegativeStock)"]
    StockVerify --> AllocNo["allocateInvoiceNumber(): <prefix>dd/MM/yy-hh/mm-AM|PM-00001"]
    AllocNo --> WriteInv["Put SAVED InvoiceRecord in db.invoices"]
    WriteInv --> WriteMov["Append Negative SALE StockMovements in db.stockMovements"]
    WriteMov --> CustCheck{"Non-Walk-in New Customer?"}
    CustCheck -->|"Yes"| CreateCust["Auto-create Customer in db.customers"]
    CustCheck -->|"No"| CreditCheck
    CreateCust --> CreditCheck{"paymentSplit.creditPaise > 0?"}
    CreditCheck -->|"Yes"| WriteLedger["Append CREDIT_SALE in db.customerLedger"]
    CreditCheck -->|"No"| SchedCheck
    WriteLedger --> SchedCheck{"hasScheduleH == true?"}
    SchedCheck -->|"Yes"| WriteSched["Log Dispensing in db.scheduleHRegister"]
    SchedCheck -->|"No"| EnqueueSync
    WriteSched --> EnqueueSync["Enqueue INVOICE, STOCK_MOVEMENT, CUSTOMER, LEDGER to syncOutbox"]

    EnqueueSync --> ResetAndPrint["Reset POS Draft -> Trigger flushOutbox() -> Open PrintPreviewModal"]
```

---

### 2.3 Offline-First Delta Sync & Conflict Resolution Sequence

```mermaid
sequenceDiagram
    participant UI as POS / Stock / Dues / Settings
    participant Repo as posRepository (Dexie RW Tx)
    participant Outbox as Dexie (syncOutbox & meta)
    participant Sync as HttpSyncService
    participant API as Fastify API (/sync/*)
    participant Store as SyncStore (InMemory / Postgres)

    UI->>Repo: Perform business mutation (e.g., Save Invoice)
    Repo->>Outbox: Write domain record + makeOutboxItem(idempotencyKey)
    Note over Sync: Triggered post-save, every 60s, or on 'online' event

    Sync->>Outbox: Query items where nextRetryAt <= now
    alt API URL missing or navigator.onLine == false
        Sync->>UI: Set status = OFFLINE (keep queued locally)
    else Online & API URL configured
        Sync->>API: POST /auth/login (if no cached JWT)
        API-->>Sync: { token }
        Sync->>API: POST /sync/push { counterId, events }
        API->>Store: pushEvents(pharmacyId, counterId, events)

        loop For each event
            alt Duplicate idempotencyKey
                Store-->>Store: Skip & mark accepted
            else INVOICE with existing (pharmacyId, counterId, invoiceNo)
                Store-->>Store: Record conflict (immutable invoice) & skip
            else ITEM / CUSTOMER / SETTINGS with incomingTs < serverTs
                Store-->>Store: Record LWW conflict & keep newer server record
            else Valid new event
                Store-->>Store: Increment seq, persist event, mark accepted
            end
        end

        API-->>Sync: { acceptedKeys, conflicts, latestCursor }
        Sync->>Outbox: bulkDelete(acceptedKeys) & bulkPut(syncConflicts)
        Note over Sync: On network/HTTP error: exponential backoff (5s * 2^attempts, max 300s)

        Sync->>API: GET /sync/pull?cursor=last_sync_cursor
        API-->>Sync: { events, latestCursor }
        Sync->>Outbox: Upsert pulled entities into Dexie & update last_sync_cursor
    end
```

---

## 3. Detailed Working of Every Module

### 3.1 Shared Core (`packages/shared`)

1. **Domain Model (`D:\PHARMACY~Software\packages\shared\src\types\domain.ts`)**
   - Defines all shared contracts across frontend, backend, and tests.
   - Key entities: `ItemMaster` (with `gstRateBps`, `schedule`: `'OTC' | 'H' | 'H1' | 'NARCOTIC'`, `packSize`, `barcodes`, `isRefrigerated`, `isNonReturnable`), `BatchRecord` (`ptrPaise`, `mrpPaise`, `expiryDate`, `expiryDisplay`), `StockMovement` (append-only deltas in base loose units), `Customer` & `CustomerLedgerEntry`, `InvoiceRecord` & `InvoiceLineRecord` & `GstSlabSummary`, `InvoiceReturnRecord`, `HeldBill`, `ScheduleHRegisterEntry`, `ExpenseRecord`, `DailyStockSnapshot`, `PharmacySettings`, `SyncOutboxItem`, and `SyncConflictRecord`.
   - All monetary values are strictly stored as **integer paise** (`100` paise = `₹1`) and rates/percentages in **basis points (bps)** (`100` bps = `1%`, `1200` bps = `12%`) to eliminate floating-point drift.

2. **Validation Schemas (`D:\PHARMACY~Software\packages\shared\src\schemas\validation.ts`)**
   - Exports Zod schemas: `itemFormSchema` (medicine master creation validation), `expenseFormSchema` (date regex `YYYY-MM-DD`, positive amount, payment mode), `syncOutboxItemSchema`, and `syncPushRequestSchema` (used by both client/server boundaries to validate sync push payloads).

3. **Invoice Calculation Engine (`D:\PHARMACY~Software\packages\shared\src\billing\computeInvoice.ts`)**
   - Pure deterministic function `computeInvoice(input: ComputeInvoiceInput): ComputedInvoiceResult`.
   - **Step 1 (Line Gross):** Computes `baseUnitsDeducted` (`qty * packSize` for packs, `qty` for loose, `0` for custom charges). Calculates `lineGrossPaise`: for loose units, `Math.round((qty * unitMrpPaise) / packSize)`; for packs/custom charges, `qty * unitMrpPaise`.
   - **Step 2 (Discount Distribution):** Supports three mutually exclusive `DiscountMode` values:
     - `PER_ITEM`: `Math.round((lineGrossPaise * discountPctBps) / 10000)`.
     - `FLAT_PERCENT` / `FLAT_AMOUNT`: Pro-rates the total flat discount across lines proportionally using `Math.floor((targetFlatDiscount * lineGross) / grossSubtotalPaise)`, placing any integer rounding residue onto the last non-zero line so line discounts sum exactly to the target discount.
   - **Step 3 (Tax-Inclusive GST Back-Calculation):** Since Indian pharmacy MRPs are tax-inclusive, `taxablePaise = Math.round((lineNetPaise * 10000) / (10000 + gstRateBps))` and `lineTaxPaise = lineNetPaise - taxablePaise`.
   - **Step 4 (Slab Aggregation & Split):** Groups lines by `gstRateBps` into `GstSlabSummary[]`. Splits tax into `CGST` (`round(tax/2)`) + `SGST` (`tax - cgst`) for intra-state, or `IGST` (`tax`) when `isIgst` is true.
   - **Step 5 (Rounding & Profitability):** Rounds `netBeforeRoundPaise` to nearest ₹1 (`100` paise) and records `roundOffPaise`. Computes `totalCogsPaise` (`baseUnitsDeducted * ptrPerBaseUnitPaise`) and `grossProfitPaise = netTaxablePaise - totalCogsPaise`.
   - **Step 6 (Payments & Words):** Resolves `PaymentSplit` (`CASH`, `UPI`, `CARD`, `CREDIT`, or `SPLIT`), computes `changeDuePaise` from `cashTenderedPaise`, flags `hasScheduleH` if any item is `H`, `H1`, or `NARCOTIC`, and converts `netPayablePaise` via `amountInWords()`.

4. **Invoice Numbering (`D:\PHARMACY~Software\packages\shared\src\billing\invoiceNumber.ts`)**
   - `formatInvoiceNumber(date, sequence, prefix)` formats invoice numbers as `<prefix>dd/MM/yy-hh/mm-AM|PM-00001`.
   - `sanitizeInvoiceNumberForFile(invoiceNo)` replaces `/` with `-` for safe file downloads and print job titles.

5. **Currency Formatting & Words (`D:\PHARMACY~Software\packages\shared\src\billing\amountInWords.ts`)**
   - `amountInWords(paise)` converts integer paise into Indian numbering words (`Crore`, `Lakh`, `Thousand`, `Hundred`, plus `Paise Only` when non-zero).
   - `formatInr(paise)` and `formatInrNumber(paise)` format numbers using `Intl.NumberFormat('en-IN')` with 2 decimal places.

6. **Print View Model (`D:\PHARMACY~Software\packages\shared\src\print\buildInvoiceViewModel.ts`)**
   - Transforms a raw `InvoiceRecord` + `PrintFormatOptions` into display-ready strings (`InvoiceViewModel`), handles `DRAFT – NOT A TAX INVOICE` / `VOID – CANCELLED` watermarks, `DUPLICATE` reprint labels, and builds an RFC-compliant UPI payment URI (`upi://pay?pa=...&pn=...&am=...&cu=INR&tn=...`) when a `upiId` is configured.

---

### 3.2 Local Database, Inventory Rules & Repositories (`apps/web/src/db`)

1. **Dexie Schema (`D:\PHARMACY~Software\apps\web\src\db\dexie.ts`)**
   - `MedPulseDB` extends `Dexie` (`medpulse_pos_db`, version 1) with 15 indexed tables:
     - Master/Config: `items`, `batches`, `customers`, `settings`, `meta`
     - Transactional/Append-Only: `stockMovements`, `customerLedger`, `invoices`, `invoiceReturns`, `scheduleHRegister`, `expenses`
     - Ephemeral/Reporting/Sync: `heldBills`, `dailyStockSnapshots`, `syncOutbox`, `syncConflicts`

2. **Default Settings (`D:\PHARMACY~Software\apps\web\src\db\defaults.ts`)**
   - Generates initial `PharmacySettings` (`id: 'default'`, `pharmacyId: 'pharm-default-01'`, `counterId: 'COUNTER-01'`), default SVG logo (`DEFAULT_LOGO_SVG`), GST slabs `[0, 500, 1200, 1800, 2800]`, role discount caps (`OWNER: 100%`, `PHARMACIST: 25%`, `CASHIER: 15%`), printer format preferences (`THERMAL_80`, `A5_LANDSCAPE`, `A4_PORTRAIT`), and default admin user (`userCode: '0000'`, `pin: '0000'`, `role: 'OWNER'`).

3. **Seeding (`D:\PHARMACY~Software\apps\web\src\db\seed.ts`)**
   - `ensureDatabaseSeeded()`: Runs on every app boot; ensures the `'default'` settings record exists and upgrades legacy teal logos if present, **leaving all medicine, customer, and invoice tables empty** for fresh production installs.
   - `seedDemoFixturesForTests()`: Populates 60 realistic Indian medicines (including Schedule H/H1/Narcotic, refrigerated, non-returnable, near-expiry, expired, low-stock, and out-of-stock batches), 3 customers, 2 ledger entries, and 2 expenses for automated testing.

4. **Inventory & FEFO Helpers (`D:\PHARMACY~Software\apps\web\src\db\repositories\inventoryHelpers.ts`)**
   - Stock is **never stored as a mutable counter**; `computeBatchStockMap()` and `computeItemStockMap()` derive live stock by summing `qtyUnitsDelta` across `stockMovements`.
   - `getBatchExpiryStatus()` classifies batches as `EXPIRED` (`daysLeft < 0`), `NEAR_EXPIRY` (`<= nearExpiryDays`, default 90), or `OK`.
   - `sortBatchesFEFO()` and `selectDefaultFefoBatch()` implement **First-Expired, First-Out (FEFO)** by prioritizing non-expired, in-stock (`> 0`) batches ordered by earliest `expiryDate`.
   - `splitUnitsToPacksAndLoose()` and `formatStockUnitsBreakdown()` convert base units into human-readable strips + loose tablets.

5. **POS Repository (`D:\PHARMACY~Software\apps\web\src\db\repositories\posRepository.ts`)**
   - Encapsulates all multi-table atomic Dexie transactions (`db.transaction('rw', ...)`) and automatically appends corresponding `SyncOutboxItem` events (`makeOutboxItem()`) with unique `idempotencyKey`s:
     - `allocateInvoiceNumber()` / `previewNextInvoiceNumber()`: Manages `invoiceSeq` & `invoiceSeqDate` in `db.meta` with `DAILY` or `NEVER` reset rules.
     - `saveInvoiceTransaction()`: Validates batch stock (unless `allowNegativeStock`), enforces Schedule-H Patient+Doctor rule, allocates invoice number, saves `InvoiceRecord`, writes negative `SALE` `StockMovement`s, auto-creates non-walk-in `Customer` if new, writes `CREDIT_SALE` to `customerLedger` if `creditPaise > 0`, logs `ScheduleHRegisterEntry` rows, and queues all created entities to `syncOutbox`.
     - `savePurchaseEntry()` & `quickAddOrTallyStock()`: Creates/updates `BatchRecord`s and appends `PURCHASE` or `ADJUSTMENT` movements.
     - `recordStockAdjustment()` & `markItemOutOfStock()`: Appends signed `ADJUSTMENT` deltas.
     - `saveItemAndOptionalBatch()`, `updateItemAndBatch()`, `deleteItemRecord()`: Manages item/batch master records and opening/delta adjustments.
     - `createCustomerRecord()`, `collectCustomerPayment()`, `deleteCustomerRecord()`: Manages customers and `PAYMENT` / `CREDIT_SALE` ledger entries.
     - `createSalesReturn()`: Validates `isNonReturnable`, computes pro-rata refund/taxable/tax paise, issues `CN-...` `InvoiceReturnRecord`, restocks batches with positive `RETURN` `StockMovement`s, and optionally posts `RETURN_CREDIT` to `customerLedger`.
     - `saveExpenseRecord()` & `updateSettings()`: Persists expenses/settings and queues them for sync.
     - `computeOpeningClosingStockForDate(dateStr)`: Replays `stockMovements` before `00:00:00` and up to `23:59:59` to compute exact opening/closing base units and PTR/MRP valuations, caching a `DailyStockSnapshot`.

---

### 3.3 State Management, Sync & Global Shortcuts (`apps/web/src/stores`, `sync`, `shortcuts`, `utils`)

1. **Auth Store (`D:\PHARMACY~Software\apps\web\src\stores\useAuthStore.ts`)**
   - Manages `AuthSession` persisted in `localStorage` (`medpulse_auth_session_v1`).
   - `loginWithCredentials()`: Validates `USER_ID` or `EMAIL` + PIN locally against `settings.users` (100% offline-capable), updates `settings.activeUser` and `counterId` in Dexie, and optionally exchanges credentials for a JWT via `POST /auth/login` if an API URL is configured and reachable.
   - `loginAsGuest()`: Signs in as `'Guest Operator'` with `CASHIER` role.

2. **POS Cart Store (`D:\PHARMACY~Software\apps\web\src\stores\usePosStore.ts`)**
   - Holds active draft state (`draftId`, customer metadata, `doctorName`, `discountMode`, `flatDiscountValue`, `isIgst`, `paymentMode`, `paymentSplit`, `cashTenderedPaise`, `lines`, `selectedLineId`, `focusQtyLineId`).
   - `addItemBatchLine()`: Increments `qtyUnits` if the same item+batch is already in cart, or appends a new line with default discount capped by `maxDiscountBps`.
   - `toggleLineLoose()`: Switches a line between Pack/Strip billing and Loose unit billing (for `packSize > 1`).
   - `exportSnapshot()` / `loadFromPayload()`: Serializes/restores drafts for Hold & Recall.
   - `compute()` & `buildDraftInvoiceRecord()`: Delegates live math to `@medpulse/shared`'s `computeInvoice()`.

3. **Sync Store & Service (`D:\PHARMACY~Software\apps\web\src\stores\useSyncStore.ts`, `D:\PHARMACY~Software\apps\web\src\sync\SyncService.ts`)**
   - `useSyncStore` tracks `status` (`SYNCED | SYNCING | OFFLINE | ERROR`), `pendingCount`, `lastSyncedAt`, `lastError`, and `isInitialBootSync`.
   - `HttpSyncService` reads API base URL from `localStorage` (`pharmacy_bills_api_url`) or `VITE_API_BASE_URL`.
   - `flushOutbox()`: Authenticates via `/auth/login`, pushes due `syncOutbox` items (`nextRetryAt <= now`) to `POST /sync/push`, deletes accepted keys, stores any server `conflicts` into `db.syncConflicts`, and applies exponential backoff (`5s * 2^(attempts-1)`, capped at `300s`) on failures.
   - `pullDelta()`: Polls `GET /sync/pull?cursor=...` and upserts incoming events across all 9 entity tables inside a single Dexie transaction, advancing `last_sync_cursor` in `db.meta`.

4. **Toast Store (`D:\PHARMACY~Software\apps\web\src\stores\useToastStore.ts`)**
   - Ephemeral notification queue (`success`, `error`, `warning`, `info`) with 3.6-second auto-dismiss.

5. **Global Keyboard Shortcuts (`D:\PHARMACY~Software\apps\web\src\shortcuts\useGlobalShortcuts.ts`)**
   - Registers window-level key handlers:
     - Navigation: `F1` (`/`), `F2` (Focus POS scan), `F3` (`/stock`), `F4` (`/dues`), `F5` (`/reports`), `F6` (`/expenses`), `F10` (`/settings`).
     - POS Actions: `F7` (Hold/Recall), `F8` (Save & Thermal 80mm), `F9` (Save & A4), `Shift+F9` (Save & A5), `Ctrl+P` (Print Preview), `Insert` (Custom Charge), `Delete` (Remove selected row), `Escape` (Void bill prompt or close help/blur input), `Ctrl+?` (Help overlay).

6. **Desktop Auto-Updater (`D:\PHARMACY~Software\apps\web\src\utils\updater.ts`)**
   - Detects Tauri runtime via `'__TAURI_INTERNALS__' in window`. In browser/PWA mode returns `BROWSER_MODE`; in Tauri desktop mode dynamically imports `@tauri-apps/plugin-updater` and `@tauri-apps/plugin-process` to check, download, install signed updates, and relaunch.

---

### 3.4 Application Shell & Feature Modules (`apps/web/src/components`, `apps/web/src/features`)

1. **Root Shell & Routing (`App.tsx`, `AppShell.tsx`, `Sidebar.tsx`, `TopBar.tsx`)**
   - `App.tsx`: Initializes DB (`ensureDatabaseSeeded()`), triggers initial sync pull, sets up a 60s background sync interval + `online`/`offline` listeners, manages theme (`medpulse_theme`), guards routes behind `useAuthStore.session`, wires global shortcuts via custom DOM events (`medpulse:focus-scan`, `medpulse:pos-action`), computes live Schedule-H compliance status for the sidebar badge, and hosts the global `PrintPreviewModal`.
   - `Sidebar.tsx`: Persistent navigation rail with pharmacy logo/DL info, shortcut badges, and live `Schedule-H / Narcotic` compliance pill (`Compliant` vs `N Needs Rx`).
   - `TopBar.tsx`: Quick search trigger (`F2`), live sync status pill + manual `Sync` button, real-time clock, shortcut help button (`Ctrl+?`), active operator/counter badge, and Sign Out button.

2. **UI Component Library (`D:\PHARMACY~Software\apps\web\src\components\ui\*.ts(x)`)**
   - Reusable accessible primitives styled with Tailwind + CSS variables (`styles/tokens.css`): `BrandLogo`, `Button` (with shortcut pill support), `Chip`, `DataGrid` (selectable clinical table), `HelpOverlay`, `Input`, `Modal`, `ShortcutBadge`, `StatusBadge`, `SummaryCard`, `Tabs`, and `ToastContainer`.

3. **Operator Login (`D:\PHARMACY~Software\apps\web\src\features\auth\LoginPage.tsx`)**
   - Split-panel login screen supporting `User ID` (`0000/0000` default), `Email`, and `Continue as Guest` modes, plus editable `Counter Terminal` ID (`COUNTER-01`) and live Online/Offline terminal status indicator.

4. **Point of Sale (`PosPage.tsx`, `HoldRecallModal.tsx`, `CustomChargeModal.tsx`, `InvoiceHistoryReturnModal.tsx`)**
   - `PosPage.tsx`: Main billing workspace featuring:
     - Customer lookup dropdown with live outstanding dues badge, `//` rapid-entry shortcuts (`Customer #`, `null`, `Generic` doctor), payment mode chips (`CASH`, `UPI`, `CARD`, `CREDIT`, `SPLIT`), and discount mode toggle (`Per-Item %` vs `Flat Bill %/₹`).
     - Fast Medicine Scan input with unclipped autocomplete showing rack location, Rx schedule badge, sellable stock, FEFO batch auto-selection, and expandable manual batch picker (blocking expired/zero-stock batches).
     - Interactive line-item grid (live quantity, strip/loose toggle, batch switcher, expiry warnings, per-line discount capped by role).
     - Statutory GST breakup summary table, Amount in Words, Cash Tendered & Change Due calculator, WhatsApp bill summary share (`https://wa.me/...`), and sticky bottom action bar (`Void`, `Hold/Recall`, `WhatsApp`, `Save & A4 / A5`, `Save & Thermal 80mm`).
   - `HoldRecallModal.tsx`: Parks and resumes `PosDraftSnapshot`s in `db.heldBills`.
   - `CustomChargeModal.tsx`: Inserts non-inventory service lines (e.g., delivery, dressing) with configurable GST slab.
   - `InvoiceHistoryReturnModal.tsx`: Lists the latest 100 saved invoices for duplicate reprinting or partial/full Sales Returns (Credit Note generation + automatic batch restocking via `createSalesReturn()`).

5. **Inventory & Stock Management (`D:\PHARMACY~Software\apps\web\src\features\stock\StockPage.tsx`)**
   - Displays 5 KPI summary cards (Active SKUs, PTR/MRP Valuation, Low Stock, Near Expiry, Expired/Out-of-Stock), search/rack/status filter chips (`ALL`, `LOW_STOCK`, `NEAR_30/60/90`, `EXPIRED`, `OUT_OF_STOCK`), and a split view with a Batch & Ledger Inspector drawer.
   - Supports New Item creation (Zod-validated via `itemFormSchema` + optional opening batch), Edit Item/Batch, Quick Add / Physical Shelf Tally (`quickAddOrTallyStock`), Confirmed Batch Increase/Reduce/Set (`recordStockAdjustment`), Mark Out of Stock, Multi-line Wholesaler Purchase Stock-In (`savePurchaseEntry`), CSV Import, and Full/Reorder CSV Export.

6. **Customer Dues & Credit Ledger (`D:\PHARMACY~Software\apps\web\src\features\dues\DuesPage.tsx`)**
   - Aggregates `db.customerLedger` per customer into total outstanding balance and ageing buckets (`0–30d`, `31–60d`, `60+d`).
   - Allows adding customers with optional opening balance, inspecting full ledger history, deleting customers, and collecting payments (`collectCustomerPayment()`), which synthesizes a printable `RCPT-...` `InvoiceRecord` and opens `PrintPreviewModal`.

7. **Shop Expenses (`D:\PHARMACY~Software\apps\web\src\features\expenses\ExpensesPage.tsx`)**
   - Tracks operational shop expenses (`RENT`, `SALARY`, `ELECTRICITY`, `TRANSPORT`, `MISC`, `CUSTOM`) validated by `expenseFormSchema`, filtered by month and category, feeding directly into Monthly Net Profit on the Reports page.

8. **Reports & Analytics (`D:\PHARMACY~Software\apps\web\src\features\reports\ReportsPage.tsx`)**
   - Live financial reconciliation across 5 tabs:
     - `DAILY`: Date-filtered sales bar chart & table (Bills, Sales, Taxable, COGS, Gross Profit) + CSV export.
     - `STOCK_DAY`: Opening (`00:00`) and Closing (`23:59`) base units + PTR/MRP valuations for any selected date via `computeOpeningClosingStockForDate()`.
     - `MONTHLY`: Month-by-month Bills, Sales, GST Collected, Gross Profit, Expenses, Net Profit (`Gross Profit - Expenses`), and Credit Billed.
     - `GST`: GST slab filing summary (`Taxable`, `CGST`, `SGST`, `IGST`, `Total Tax`).
     - `COMPLIANCE`: Statutory `Schedule-H / H1 / Narcotic` dispensing register + Top 10 selling medicines by revenue.

9. **Settings & Hardware (`D:\PHARMACY~Software\apps\web\src\features\settings\SettingsPage.tsx`)**
   - 5 configuration tabs + bottom About/Update section:
     - `PHARMACY`: Store name, logo upload (Data URL), DL No, GSTIN, state, UPI VPA ID, address, terms & conditions.
     - `BILLING`: Counter ID, invoice prefix, daily/never reset rule, near-expiry threshold, GST slabs, negative stock override, default IGST, loyalty toggle, dark mode.
     - `PRINTERS`: Default format, thermal roll width (`80mm`/`58mm`), auto-print toggle, OS printer names, `--kiosk-printing` guide.
     - `ROLES`: Role discount caps (`OWNER`/`PHARMACIST`/`CASHIER`), operator switcher, and credential editor (User ID, Email, Name, PIN).
     - `BACKUP`: Full IndexedDB JSON Export & Restore, HID Barcode Scanner Wedge test input, Neon Sync API URL configuration & test, and Sync Conflict Log viewer.
     - `About`: Displays version/author info, `Check for Updates` trigger (`checkForAppUpdates()`), and local-storage editor for author social IDs.

---

### 3.5 Multi-Format Print Engine (`apps/web/src/components/print`)

1. **`PrintPreviewModal.tsx`**: Modal dialog supporting live format switching via `1` (80mm Thermal), `2` (A5 Landscape), `3` (A4 Portrait), zoom (`Fit`, `50%`–`125%`), per-format persisted toggles (copies `1–5`, font size `S/M/L`, copy label, logo, batch, expiry, composition, HSN, GST summary, amount in words, UPI QR, terms, margin guides), `Enter` to print, and `Save as PDF` / `Print`.
2. **`useQrDataUrl.ts`**: Uses the `qrcode` library to asynchronously render `vm.upiUri` into a PNG Data URL when UPI QR display is enabled.
3. **`ThermalReceipt.tsx`**: Continuous `80mm` or `58mm` monospace receipt layout with two-line item entries, compact GST slab summary, and UPI QR.
4. **`A5Invoice.tsx`**: Paginated A5 Landscape layout (`9` lines per page, `194mm × 132mm`) with continuation footers and GST/totals block on the final page.
5. **`A4Invoice.tsx`**: Paginated A4 Portrait tax invoice (`22` lines per page, `186mm × 273mm`) with detailed SGST/CGST/IGST columns, slab summary table, UPI QR, and authorised signatory block.
6. **`printIframe.ts`**: Renders the selected DOM node (`[data-print-doc]`) inside a hidden isolated `<iframe>`, clones all parent `<style>` and stylesheet links, waits for `document.fonts.ready`, dynamically measures thermal receipt `scrollHeight` to compute exact `@page { size: <width>mm <height>mm; margin: 0; }` (avoiding blank tail feed or clipped thermal pages), duplicates HTML for `copies`, invokes `iframe.contentWindow.print()`, and cleans up.

---

### 3.6 Desktop Packaging & Rust Backend (`apps/web/src-tauri`)

1. **`main.rs` & `lib.rs`**: Boots the Tauri v2 Windows application (`windows_subsystem = "windows"`), registers `tauri_plugin_process` and `tauri_plugin_updater`, and exposes two IPC commands:
   - `get_app_info()`: Returns static app metadata (`name`, `version`, `author`, `built_on`, `runtime`).
   - `compute_invoice_rust(lines)`: Exposes Rust-side invoice calculation to the frontend.
2. **`billing.rs`**: Implements `compute_totals_paise()` in integer `i64` paise mirroring `packages/shared/src/billing/computeInvoice.ts`, verified by the `golden_fixture_matches_paise` Cargo test.
3. **`tauri.conf.json` & `scripts/build-windows-installer.ps1`**: Configures `Pharmacy Bills v1.0.1` (`1366×840`, min `960×640`), WiX `.msi` bundling with updater artifact signing (`createUpdaterArtifacts: true`), embedded minisign `pubkey`, and GitHub Releases `latest.json` endpoint. The PowerShell script resolves MinGW/WinLibs if present, loads `.tauri-updater.key` into `TAURI_SIGNING_PRIVATE_KEY`, and executes `npm run tauri:build`.

---

### 3.7 Cloud Sync API & Database (`apps/api`)

1. **`server.ts` & `app.ts`**: Fastify v5 server configuring `@fastify/cors` and `@fastify/jwt` with 5 routes:
   - `GET /health`: Health probe (`{ ok: true, service: 'medpulse-sync-api' }`).
   - `POST /auth/login`: Validates credentials via Zod and returns a signed JWT containing `pharmacyId`, `userId`, `email`, and `role`.
   - `GET /sync/pull?cursor=N`: JWT-protected delta pull returning `{ events, latestCursor }` scoped to `claims.pharmacyId`.
   - `POST /sync/push`: JWT-protected batch push validated against `syncPushRequestSchema`.
   - `GET /backup/export`: JWT-protected tenant snapshot export (`events` + `conflicts`).
2. **`syncStore.ts` (`InMemorySyncStore`)**: Implements the `SyncStore` interface with:
   - **Idempotency deduplication:** Tracks `idempotencyKey` so retries never duplicate mutations.
   - **Immutable invoice protection:** Checks `pharmacyId:counterId:invoiceNo` and logs a conflict rather than overwriting an existing saved invoice.
   - **Last-Write-Wins (LWW) conflict resolution:** For mutable master data (`ITEM`, `CUSTOMER`, `SETTINGS`), compares incoming `updatedAt`/`createdAt` against the latest server timestamp and rejects stale edits while logging a `ConflictEntry`.
3. **`prisma/schema.prisma`**: Defines the PostgreSQL / Neon schema (`Pharmacy`, `SyncEvent` with unique `idempotencyKey` and `[pharmacyId, seq]` index, `Invoice` with `[pharmacyId, counterId, invoiceNo]` unique key, `StockMovement`, and `ConflictLog`). *(Note: At runtime in `app.ts`, `buildApp()` currently defaults to `InMemorySyncStore` unless a Prisma-backed `SyncStore` implementation is passed via `BuildAppOptions.store`.)*

---

### 3.8 Automated Test Suite

| Test Layer | File Path | Coverage |
| :--- | :--- | :--- |
| Shared billing math | `D:\PHARMACY~Software\packages\shared\src\billing\computeInvoice.test.ts` | Golden fixture integer-paise, GST slab decomposition, flat/per-item discounts, rounding |
| Print view model | `D:\PHARMACY~Software\packages\shared\src\print\buildInvoiceViewModel.test.ts` | Draft/Void watermarks, duplicate copy labels, UPI QR URI generation |
| Local DB & Repository | `D:\PHARMACY~Software\apps\web\src\db\repositories\posRepository.test.ts` | Dexie (`fake-indexeddb`) transactions, FEFO, stock guards, Schedule-H, returns, snapshots |
| Auth Store | `D:\PHARMACY~Software\apps\web\src\stores\useAuthStore.test.ts` | User ID, Email, Guest login, invalid PIN rejection, localStorage session |
| Sync API | `D:\PHARMACY~Software\apps\api\src\app.test.ts` | Health, JWT auth, push idempotency, invoice conflict detection, LWW resolution, pull cursor |
| Rust Verifier | `D:\PHARMACY~Software\apps\web\src-tauri\src\billing.rs` | `golden_fixture_matches_paise` matching TS engine to the paisa |
| End-to-End (Playwright) | `D:\PHARMACY~Software\apps\web\e2e\pos.spec.ts` | Full browser POS workflows |
