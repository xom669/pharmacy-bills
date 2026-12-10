# Pharmacy Bills — Quick Pictured User Guide

A short, visual walkthrough to get started with **Pharmacy Bills** in under 2 minutes.

---

## 1. Sign In & First-Time Setup

![Sign In Screen](docs/guide-images/01-login.png)

1. **Default Login:** On a fresh install, enter User ID `0000` and PIN `0000`, then press `Enter`. You can also use **Email Login** or click **Continue as Guest** for fast counter billing.
2. **Store Setup (`F10`):** Go to **Settings & Hardware (`F10`)** to enter your Pharmacy Name, D.L. No, GSTIN, UPI ID (for QR codes), and change the default `0000 / 0000` credentials under **Users & Roles**.

---

## 2. Fast Counter Billing (`F1`)

![POS Billing Screen](docs/guide-images/02-pos-billing.png)

1. **Patient & Doctor:** Select a customer from the dropdown or type a new name. For **Schedule-H / H1 / Narcotic** medicines, Patient Name and Prescribing Doctor are required.
   - *Quick shortcut:* Type `//` in Name → `Customer #`, Phone/Age → `null`, Doctor → `Generic`.
2. **Scan or Search (`F2`):** Press `F2`, scan a barcode or type a medicine/salt name, and press `Enter`. **FEFO** automatically picks the earliest non-expired batch and blocks expired stock.
3. **Quantity, Units & Discount:** Enter Qty → `Enter` → Discount % → `Enter` to jump back to scan. Click the unit pill (e.g., `Strip`) to switch to loose tablets, or change batches from the dropdown.
4. **Payment & Hold:** Pick `Cash`, `UPI / QR`, `Card`, `Credit / Due`, or `Split`. Press `Ins` to add a delivery/custom charge, `F7` to **Hold / Recall** a bill, or **History / Return** for reprints and sales returns.

---

## 3. Print Preview & PDF Export (`F8` / `F9`)

![Print Preview Modal](docs/guide-images/03-print-preview.png)

- Press **`F8`** to Save & Thermal 80mm, **`F9`** for A4 Portrait, **`Shift + F9`** for A5 Landscape, or **`Ctrl + P`** for a watermarked Draft Preview.
- Inside Print Preview, press **`1`**, **`2`**, or **`3`** to switch paper formats, toggle fields (Batch, Expiry, HSN, UPI QR) in the right panel, and press **`Enter`** to print or click **Save as PDF**.

---

## 4. Items & Stock Inventory (`F3`)

![Stock Inventory Screen](docs/guide-images/04-stock-inventory.png)

- Use **+ New Item** to add medicines or **Reorder / Stock-In** to record multi-batch wholesaler purchase bills.
- Filter by **Low Stock**, **Near Exp (≤30/60/90d)**, **Expired**, or **Out of Stock**.
- Click any medicine row to open the right-hand **Batch Inspector** to run **Add Stock / Tally**, confirmed **+ / − Qty** adjustments, or **Import / Export CSV**.

---

## 5. Customer Dues & Credit Collection (`F4`)

![Customer Dues Screen](docs/guide-images/05-customer-dues.png)

- Credit bills automatically appear here with `0–30d`, `31–60d`, and `60+d` ageing columns.
- Click a customer row, click **Collect Payment**, choose Cash/UPI/Card, and click **Save & Print Receipt** to update their balance and print a receipt.

---

## 6. Reports, Expenses & Backup (`F5` / `F6` / `F10`)

![Reports and Analytics Screen](docs/guide-images/06-reports.png)

- **Reports (`F5`):** Switch between **Daily Sales & Profit**, **Opening / Closing Stock**, **Monthly Summary** (Gross Profit minus Expenses from `F6`), **GST Filing**, and **Schedule-H & Top Items**.
- **Backup (`F10`):** Export/restore a full `.json` snapshot anytime under **Settings → Backup, Scanner & Sync**.

---

## Quick Keyboard Cheat Sheet

| Shortcut | Action | Shortcut | Action |
| :--- | :--- | :--- | :--- |
| `F1` | Sales (Invoice POS) | `F7` | Hold / Recall Bill |
| `F2` | Focus Medicine / Barcode Scan | `F8` | Save & Print Thermal 80mm |
| `F3` | Items / Stock | `F9` / `Shift+F9` | Save & Print A4 / A5 |
| `F4` | Customer Dues | `Ctrl + P` | Draft Print Preview |
| `F5` | Reports & Analytics | `Ins` / `Del` | Custom Charge / Delete Row |
| `F6` | Shop Expenses | `Esc` | Void Bill / Close Modal |
| `F10` | Settings & Hardware | `Ctrl + ?` | Open Shortcuts Help |
