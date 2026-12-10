import { expect, test, type Page } from '@playwright/test';

async function signInDefault(page: Page) {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole('button', { name: /Sign In with User ID/i }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByText('Sales (Invoice POS)')).toBeVisible();
}

async function seedGoldenItemsViaIndexedDB(page: Page) {
  await page.evaluate(async () => {
    const req = indexedDB.open('medpulse_pos_db');
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

    const now = new Date();
    const futureIso = new Date(now.getTime() + 365 * 86400000).toISOString().slice(0, 10);
    const pastIso = new Date(now.getTime() - 30 * 86400000).toISOString().slice(0, 10);
    const nowIso = now.toISOString();

    const items = [
      { id: 'item-01', pharmacyId: 'pharm-default-01', name: 'Augmentin 625 Duo Tablet', composition: 'Amoxycillin 500mg + Clavulanic Acid 125mg', manufacturer: 'GSK', category: 'Antibiotic', hsnCode: '300410', gstRateBps: 1200, schedule: 'H', packSize: 10, packUnitLabel: 'Strip', looseUnitLabel: 'Tab', barcodes: ['8901234500011'], rackLocation: 'Rack B-4', reorderLevelUnits: 30, defaultDiscountBps: 1000, isRefrigerated: false, isNonReturnable: false, isActive: true, updatedAt: nowIso, updatedBy: 'Admin' },
      { id: 'item-02', pharmacyId: 'pharm-default-01', name: 'Pan-D Capsule (SR)', composition: 'Pantoprazole 40mg + Domperidone 30mg', manufacturer: 'Alkem Lab', category: 'Gastro', hsnCode: '300490', gstRateBps: 1200, schedule: 'H', packSize: 15, packUnitLabel: 'Strip', looseUnitLabel: 'Cap', barcodes: ['8901234500028'], rackLocation: 'Rack A-1', reorderLevelUnits: 30, defaultDiscountBps: 1500, isRefrigerated: false, isNonReturnable: false, isActive: true, updatedAt: nowIso, updatedBy: 'Admin' },
      { id: 'item-03', pharmacyId: 'pharm-default-01', name: 'Telma 40mg Tablet', composition: 'Telmisartan IP 40mg', manufacturer: 'Glenmark', category: 'Cardiac', hsnCode: '300490', gstRateBps: 1200, schedule: 'H', packSize: 15, packUnitLabel: 'Strip', looseUnitLabel: 'Tab', barcodes: ['8901234500035'], rackLocation: 'Rack C-2', reorderLevelUnits: 30, defaultDiscountBps: 1200, isRefrigerated: false, isNonReturnable: false, isActive: true, updatedAt: nowIso, updatedBy: 'Admin' },
      { id: 'item-04', pharmacyId: 'pharm-default-01', name: 'Calpol 650mg Tablet', composition: 'Paracetamol IP 650mg', manufacturer: 'GSK Consumer', category: 'Analgesic', hsnCode: '300490', gstRateBps: 1200, schedule: 'OTC', packSize: 15, packUnitLabel: 'Strip', looseUnitLabel: 'Tab', barcodes: ['8901234500042'], rackLocation: 'Rack E-1', reorderLevelUnits: 30, defaultDiscountBps: 0, isRefrigerated: false, isNonReturnable: false, isActive: true, updatedAt: nowIso, updatedBy: 'Admin' },
      { id: 'item-05', pharmacyId: 'pharm-default-01', name: 'Cetirizine 10mg Tablet (Cetzine)', composition: 'Cetirizine 10mg', manufacturer: 'Dr. Reddys', category: 'Antihistamine', hsnCode: '300490', gstRateBps: 500, schedule: 'OTC', packSize: 10, packUnitLabel: 'Strip', looseUnitLabel: 'Tab', barcodes: ['8901234500059'], rackLocation: 'Rack E-3', reorderLevelUnits: 30, defaultDiscountBps: 500, isRefrigerated: false, isNonReturnable: false, isActive: true, updatedAt: nowIso, updatedBy: 'Admin' },
      { id: 'item-07', pharmacyId: 'pharm-default-01', name: 'Azithral 500mg Tablet', composition: 'Azithromycin 500mg', manufacturer: 'Alembic', category: 'Antibiotic', hsnCode: '300420', gstRateBps: 1200, schedule: 'H', packSize: 5, packUnitLabel: 'Strip', looseUnitLabel: 'Tab', barcodes: ['8901234500073'], rackLocation: 'Rack B-2', reorderLevelUnits: 15, defaultDiscountBps: 1000, isRefrigerated: false, isNonReturnable: false, isActive: true, updatedAt: nowIso, updatedBy: 'Admin' },
    ];

    const batches = [
      { id: 'b-01', pharmacyId: 'pharm-default-01', itemId: 'item-01', batchNo: 'AUG2409', expiryDate: futureIso, expiryDisplay: '12/27', ptrPaise: 16200, mrpPaise: 22350, supplierName: 'Supplier', purchaseBillNo: 'P-1', purchaseDate: nowIso.slice(0, 10), updatedAt: nowIso, updatedBy: 'Admin' },
      { id: 'b-02', pharmacyId: 'pharm-default-01', itemId: 'item-02', batchNo: 'PND8812', expiryDate: futureIso, expiryDisplay: '12/27', ptrPaise: 13800, mrpPaise: 19900, supplierName: 'Supplier', purchaseBillNo: 'P-1', purchaseDate: nowIso.slice(0, 10), updatedAt: nowIso, updatedBy: 'Admin' },
      { id: 'b-03', pharmacyId: 'pharm-default-01', itemId: 'item-03', batchNo: 'TLM9134', expiryDate: futureIso, expiryDisplay: '12/27', ptrPaise: 10500, mrpPaise: 14850, supplierName: 'Supplier', purchaseBillNo: 'P-1', purchaseDate: nowIso.slice(0, 10), updatedAt: nowIso, updatedBy: 'Admin' },
      { id: 'b-04', pharmacyId: 'pharm-default-01', itemId: 'item-04', batchNo: 'CLP1102', expiryDate: futureIso, expiryDisplay: '12/27', ptrPaise: 2250, mrpPaise: 3350, supplierName: 'Supplier', purchaseBillNo: 'P-1', purchaseDate: nowIso.slice(0, 10), updatedAt: nowIso, updatedBy: 'Admin' },
      { id: 'b-05', pharmacyId: 'pharm-default-01', itemId: 'item-05', batchNo: 'CTZ0449', expiryDate: futureIso, expiryDisplay: '12/27', ptrPaise: 1400, mrpPaise: 2150, supplierName: 'Supplier', purchaseBillNo: 'P-1', purchaseDate: nowIso.slice(0, 10), updatedAt: nowIso, updatedBy: 'Admin' },
      { id: 'b-07-exp', pharmacyId: 'pharm-default-01', itemId: 'item-07', batchNo: 'AZIEXP01', expiryDate: pastIso, expiryDisplay: '11/26', ptrPaise: 9400, mrpPaise: 13100, supplierName: 'Supplier', purchaseBillNo: 'P-0', purchaseDate: nowIso.slice(0, 10), updatedAt: nowIso, updatedBy: 'Admin' },
      { id: 'b-07-ok', pharmacyId: 'pharm-default-01', itemId: 'item-07', batchNo: 'AZIOK01', expiryDate: futureIso, expiryDisplay: '12/27', ptrPaise: 9400, mrpPaise: 13100, supplierName: 'Supplier', purchaseBillNo: 'P-1', purchaseDate: nowIso.slice(0, 10), updatedAt: nowIso, updatedBy: 'Admin' },
    ];

    const movements = batches.map((b) => ({
      id: `mov-${b.id}`,
      pharmacyId: 'pharm-default-01',
      itemId: b.itemId,
      batchId: b.id,
      type: 'OPENING',
      qtyUnitsDelta: 100,
      unitCostPaise: 500,
      referenceType: 'OPENING',
      referenceId: 'SEED',
      counterId: 'COUNTER-01',
      createdAt: nowIso,
      createdBy: 'Admin',
    }));

    const tx = db.transaction(['items', 'batches', 'stockMovements'], 'readwrite');
    for (const i of items) tx.objectStore('items').put(i);
    for (const b of batches) tx.objectStore('batches').put(b);
    for (const m of movements) tx.objectStore('stockMovements').put(m);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  });
  await page.reload();
  await expect(page.getByText('Sales (Invoice POS)')).toBeVisible();
}

test.describe('Pharmacy Bills E2E', () => {
  test('starts completely fresh, supports 0000/0000, Guest mode, Dark/Light theme, and Settings About', async ({
    page,
  }) => {
    await page.goto('/settings');
    await expect(page).toHaveURL(/\/login$/);

    // Guest login
    await page.getByRole('button', { name: /Continue as Guest/i }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByText('Guest Operator')).toBeVisible();

    // Sign out
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await expect(page).toHaveURL(/\/login$/);

    // Default 0000 / 0000 User ID login
    await page.getByRole('button', { name: /Sign In with User ID/i }).click();
    await expect(page).toHaveURL(/\/settings$/);

    // Verify Software Info + Brand Logo + runtime Version + Logo Editor + Business Name Font + Theme toggle
    await expect(page.getByRole('heading', { name: 'Software Info' })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Pharmacy Bills Logo' }).first()).toBeVisible();
    await expect(page.getByText(/Version \d+\.\d+\.\d+/).first()).toBeVisible();

    await page.getByLabel('Bill Business Name Font').selectOption('CLASSIC_SERIF');
    await page.getByRole('button', { name: 'Default', exact: true }).click();
    await page.getByRole('button', { name: 'Edit Logo' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit & Resize Pharmacy Logo' })).toBeVisible();
    await page.getByRole('button', { name: 'Wide (Banner)' }).click();
    await page.getByRole('button', { name: 'Apply & Save Logo' }).click();
    await expect(page.getByRole('dialog', { name: 'Edit & Resize Pharmacy Logo' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Remove Logo' }).click();
    await expect(page.getByText('No Logo Set')).toBeVisible();

    await page.getByRole('button', { name: /Theme: Light \(Default\)/i }).click();
    await expect(page.locator('html')).toHaveClass(/dark/);
    await page.getByRole('button', { name: /Theme: Dark/i }).click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);

    // Verify Authentications & Security: add multiple users + change User ID & Password
    await page.getByRole('tab', { name: 'Authentications & Security' }).click();
    await expect(page.getByText('Default Login Credentials Active (0000 / 0000)')).toBeVisible();

    await page.getByRole('button', { name: 'Add User' }).click();
    await page.getByLabel('Full Name *', { exact: true }).fill('Priya Sharma');
    await page.getByLabel('User ID *', { exact: true }).fill('PHARM01');
    await page.getByLabel('Password / PIN *', { exact: true }).fill('pass1234');
    await page.getByLabel('Confirm Password / PIN *', { exact: true }).fill('pass1234');
    await page.getByRole('button', { name: 'Create User' }).click();
    await expect(page.getByText('User ID: PHARM01')).toBeVisible();

    // Update PHARM01 User ID & Password and Admin 0000 -> OWNER1
    await page.getByRole('button', { name: 'Edit ID & Password' }).nth(1).click();
    await page.getByLabel('User ID *', { exact: true }).fill('PHARM02');
    await page.getByLabel('New Password / PIN (leave blank to keep current)', { exact: true }).fill('pharm999');
    await page.getByLabel('Confirm New Password / PIN', { exact: true }).fill('pharm999');
    await page.getByRole('button', { name: 'Save User Credentials' }).click();
    await expect(page.getByText('User ID: PHARM02')).toBeVisible();

    await page.getByRole('button', { name: 'Change Default 0000 ID & Password' }).click();
    await page.getByLabel('User ID *', { exact: true }).fill('OWNER1');
    await page.getByLabel('New Password / PIN (leave blank to keep current)', { exact: true }).fill('owner999');
    await page.getByLabel('Confirm New Password / PIN', { exact: true }).fill('owner999');
    await page.getByRole('button', { name: 'Save User Credentials' }).click();
    await expect(page.getByText('User ID: OWNER1')).toBeVisible();

    // Sign out and verify logging in as newly created & updated PHARM02 works
    await page.getByRole('button', { name: 'Sign Out' }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByLabel('Operator User ID').fill('PHARM02');
    await page.getByLabel('PIN / Password').fill('pharm999');
    await page.getByRole('button', { name: /Sign In with User ID/i }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByText('Priya Sharma').first()).toBeVisible();

    // Verify fresh Stock is 0 items
    await page.keyboard.press('F3');
    await expect(page).toHaveURL(/\/stock$/);
    await expect(page.getByText('No records found.')).toBeVisible();
  });

  test('converts // in POS fields and manages Stock & Customer Dues CRUD', async ({ page }) => {
    await signInDefault(page);

    const custInput = page.getByPlaceholder('Walk-in Customer or // for Customer #');
    await custInput.fill('//');
    await expect(custInput).toHaveValue(/^Customer \d+$/);

    const phoneInput = page.getByPlaceholder('10-digit mobile or //');
    await phoneInput.fill('//');
    await expect(phoneInput).toHaveValue('null');

    const ageInput = page.getByPlaceholder('Age');
    await ageInput.fill('//');
    await expect(ageInput).toHaveValue('null');

    const docInput = page.getByPlaceholder('Dr. Name or // for Generic');
    await docInput.fill('//');
    await expect(docInput).toHaveValue('Generic');

    // Add & Delete Customer in Customer Dues
    await page.keyboard.press('F4');
    await expect(page).toHaveURL(/\/dues$/);
    await page.getByRole('button', { name: 'Add Customer' }).click();
    await page.getByLabel('Customer Name *').fill('E2E Test Customer');
    await page.getByLabel('Opening Due (₹)').fill('250');
    await page.getByRole('button', { name: 'Save Customer' }).click();
    await expect(page.getByText('E2E Test Customer').first()).toBeVisible();
    await page.getByRole('button', { name: 'Delete Customer' }).click();
    await page.getByRole('button', { name: 'Delete Customer' }).last().click();
    await expect(page.getByText('E2E Test Customer')).toHaveCount(0);

    // Add medicine with 100 Opening Strips -> verify 1000 Tabs / 100 Strips
    await page.keyboard.press('F3');
    await page.getByRole('button', { name: 'New Item' }).click();
    await page.getByLabel('Medicine Name *').fill('Medicine X 100');
    await page.getByLabel('Manufacturer').fill('Cipla');
    await page.getByLabel(/Opening Strips/i).fill('100');
    await page.getByRole('button', { name: 'Save Medicine' }).click();
    await expect(page.getByText('1000 Tabs').first()).toBeVisible();
    await expect(page.getByText('100 Strips').first()).toBeVisible();
    await page.getByText('Medicine X 100', { exact: true }).first().click();
    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.getByRole('button', { name: 'Delete Permanently' }).click();

    // Add, Stock-In, Edit MRP/Qty, Out-of-Stock, and Delete in Items / Stock
    await page.getByRole('button', { name: 'New Item' }).click();
    await page.getByLabel('Medicine Name *').fill('Dolo 650 Test');
    await page.getByLabel(/Salt \/ Composition/i).fill('Paracetamol 650mg');
    await page.getByLabel('Manufacturer').fill('Micro Labs');
    await page.getByRole('button', { name: 'Save Medicine' }).click();
    await expect(page.getByRole('table').getByText('Dolo 650 Test', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: /Reorder \/ Stock-In/i }).click();
    await page.getByLabel('Supplier Bill No *').fill('SUP-101');
    await page.getByLabel('Batch No').first().fill('DL101');
    await page.getByRole('button', { name: '+ Add Batch Line' }).click();
    await page.getByLabel('Batch No').nth(1).fill('DL102');
    await page.getByRole('button', { name: 'Save Purchase Stock-In' }).click();

    await page.getByText('Dolo 650 Test', { exact: true }).first().click();
    // Test manual batch increase & confirmation popup (+25 Tabs on DL101)
    await page.getByRole('button', { name: '+ / − Qty' }).first().click();
    await page.getByLabel(/Loose Tabs/i).fill('25');
    await page.getByRole('button', { name: 'Review & Confirm Change' }).click();
    await expect(page.getByText(/Confirm updating Batch/i)).toBeVisible();
    await page.getByRole('button', { name: 'Confirm & Save Batch Qty' }).click();

    await page.getByRole('button', { name: /Edit Item \/ MRP \/ Qty/i }).click();
    await page.getByLabel('Qty (Base Units)').fill('85');
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await expect(page.getByText('135 Tabs').first()).toBeVisible();

    // Quick Add 50 Strips (+500 Tabs -> 635 Tabs) then Manual Tally
    await page.getByRole('button', { name: 'Add Stock / Tally' }).click();
    await page.getByRole('button', { name: '+50 Strips' }).click();
    await page.getByRole('button', { name: 'Add Stock & Tally' }).click();
    await expect(page.getByText('635 Tabs').first()).toBeVisible();

    await page.getByRole('button', { name: 'Add Stock / Tally' }).click();
    await page.getByRole('button', { name: /Manual Physical Tally/i }).click();
    await page.getByLabel(/Counted Strips/i).fill('20');
    await page.getByLabel(/Counted Loose Tabs/i).fill('50');
    await page.getByRole('button', { name: 'Save Manual Tally' }).click();
    await expect(page.getByText('300 Tabs').first()).toBeVisible();

    await page.getByRole('button', { name: 'Keep Out of Stock' }).click();
    await expect(page.getByText('0 Tabs').first()).toBeVisible();

    await page.getByRole('button', { name: 'Delete', exact: true }).click();
    await page.getByRole('button', { name: 'Delete Permanently' }).click();
    await expect(page.getByRole('table').getByText('Dolo 650 Test', { exact: true })).toHaveCount(0);
  });

  test('keyboard-only 5-item golden fixture billing, 3-format print preview, and zero external requests', async ({
    page,
  }) => {
    const externalRequests: string[] = [];
    page.on('request', (req) => {
      const url = req.url();
      if (!url.startsWith('http://localhost') && !url.startsWith('data:') && !url.startsWith('blob:')) {
        externalRequests.push(url);
      }
    });

    await signInDefault(page);
    await seedGoldenItemsViaIndexedDB(page);

    // Inject an oversized 1200x900 logo picture into IndexedDB settings to prove bills keep it inside ~1cm x 1cm
    await page.evaluate(async () => {
      const c = document.createElement('canvas');
      c.width = 1200;
      c.height = 900;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0f766e';
        ctx.fillRect(0, 0, 1200, 900);
      }
      const hugeLogoDataUrl = c.toDataURL('image/png');
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('medpulse_pos_db');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(['settings'], 'readwrite');
          const store = tx.objectStore('settings');
          const getReq = store.get('default');
          getReq.onsuccess = () => {
            const s = getReq.result;
            if (s) {
              s.profile.logoDataUrl = hugeLogoDataUrl;
              store.put(s);
            }
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      });
    });
    await page.reload();

    await page.getByPlaceholder('Walk-in Customer or // for Customer #').fill('Rajesh Patel');
    await page.getByPlaceholder('Dr. Name or // for Generic').fill('Dr. A. Verma, MBBS');

    const items = [
      { query: 'Augmentin 625', qty: '2', disc: '10' },
      { query: 'Pan-D Capsule', qty: '3', disc: '15' },
      { query: 'Telma 40mg', qty: '2', disc: '12' },
      { query: 'Calpol 650mg', qty: '3', disc: '0' },
      { query: 'Cetirizine 10mg', qty: '2', disc: '5' },
    ];

    for (const item of items) {
      await page.keyboard.press('F2');
      const scan = page.getByTestId('pos-scan-input');
      await scan.fill(item.query);
      await expect(page.getByTestId('pos-scan-dropdown')).toBeVisible();
      await page.keyboard.press('Enter');
      await page.keyboard.type(item.qty);
      await page.keyboard.press('Enter');
      await page.keyboard.type(item.disc);
      await page.keyboard.press('Enter');
    }

    await expect(page.getByTestId('pos-net-payable')).toHaveText('₹1,312.00');

    await page.keyboard.press('F8');
    await expect(page.getByRole('dialog', { name: 'Print Preview' })).toBeVisible();
    await expect(page.locator('[data-print-doc="thermal"]')).toContainText('₹1,312.00');
    const thermalLogoBox = await page.locator('[data-print-logo="thermal"]').boundingBox();
    expect(thermalLogoBox).not.toBeNull();
    expect(thermalLogoBox!.width).toBeLessThanOrEqual(45);
    expect(thermalLogoBox!.height).toBeLessThanOrEqual(45);

    await page.keyboard.press('2');
    await expect(page.locator('[data-print-doc="a5"]')).toContainText('₹1,312.00');
    const a5LogoBox = await page.locator('[data-print-logo="a5"]').boundingBox();
    expect(a5LogoBox).not.toBeNull();
    expect(a5LogoBox!.width).toBeLessThanOrEqual(45);
    expect(a5LogoBox!.height).toBeLessThanOrEqual(45);

    await page.keyboard.press('3');
    await expect(page.locator('[data-print-doc="a4"]')).toContainText('₹1,312.00');
    const a4LogoBox = await page.locator('[data-print-logo="a4"]').boundingBox();
    expect(a4LogoBox).not.toBeNull();
    expect(a4LogoBox!.width).toBeLessThanOrEqual(45);
    expect(a4LogoBox!.height).toBeLessThanOrEqual(45);

    await page.keyboard.press('Escape');
    expect(externalRequests).toEqual([]);
  });

  test('blocks expired batches and enforces Schedule-H validation', async ({ page }) => {
    await signInDefault(page);
    await seedGoldenItemsViaIndexedDB(page);

    // Inject an oversized 1200x900 logo picture into IndexedDB settings to prove bills keep it inside ~1cm x 1cm
    await page.evaluate(async () => {
      const c = document.createElement('canvas');
      c.width = 1200;
      c.height = 900;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0f766e';
        ctx.fillRect(0, 0, 1200, 900);
      }
      const hugeLogoDataUrl = c.toDataURL('image/png');
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('medpulse_pos_db');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(['settings'], 'readwrite');
          const store = tx.objectStore('settings');
          const getReq = store.get('default');
          getReq.onsuccess = () => {
            const s = getReq.result;
            if (s) {
              s.profile.logoDataUrl = hugeLogoDataUrl;
              store.put(s);
            }
          };
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
        };
      });
    });
    await page.reload();

    await page.keyboard.press('F2');
    await page.getByTestId('pos-scan-input').fill('Azithral');
    await page.getByRole('button', { name: /All Batches/i }).click();
    const expiredBtn = page.getByRole('button', { name: /EXPIRED/i });
    await expect(expiredBtn).toBeDisabled();

    await page.keyboard.press('F2');
    await page.keyboard.press('Enter');
    await page.keyboard.press('F8');
    await expect(page.getByText('Schedule-H Compliance Required')).toBeVisible();
  });
});
