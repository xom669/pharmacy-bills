import type { PharmacySettings, PrintFormat, PrintFormatOptions } from '@medpulse/shared';

const LEGACY_TEAL_LOGO_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
    <rect width="64" height="64" rx="12" fill="#00685f"/>
    <path d="M27 16h10v11h11v10H37v11H27V37H16V27h11V16z" fill="#ffffff"/>
  </svg>`
)}`;

export const DEFAULT_LOGO_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">
    <defs><linearGradient id="g" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#8B5CF6"/><stop offset="55%" stop-color="#7C3AED"/><stop offset="100%" stop-color="#5B21B6"/></linearGradient></defs>
    <rect x="1" y="1" width="62" height="62" rx="15" fill="url(#g)"/>
    <path d="M17 13L47 41M47 13L17 41" stroke="#FFFFFF" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
    <ellipse cx="32" cy="51.5" rx="4.6" ry="5.4" stroke="#FFFFFF" stroke-width="3.2"/>
  </svg>`
)}`;

export { LEGACY_TEAL_LOGO_SVG };

const DEFAULT_FORMAT_OPTIONS: Record<PrintFormat, PrintFormatOptions> = {
  THERMAL_80: {
    copies: 1,
    copyLabel: 'NONE',
    showLogo: true,
    showBatch: true,
    showExpiry: true,
    showComposition: false,
    showHsn: false,
    showGstSummary: true,
    showAmountInWords: true,
    showUpiQr: false,
    showTerms: true,
    fontSize: 'M',
    showMarginGuides: false,
  },
  A5_LANDSCAPE: {
    copies: 1,
    copyLabel: 'ORIGINAL FOR RECIPIENT',
    showLogo: true,
    showBatch: true,
    showExpiry: true,
    showComposition: true,
    showHsn: true,
    showGstSummary: true,
    showAmountInWords: true,
    showUpiQr: true,
    showTerms: true,
    fontSize: 'M',
    showMarginGuides: false,
  },
  A4_PORTRAIT: {
    copies: 1,
    copyLabel: 'ORIGINAL FOR RECIPIENT',
    showLogo: true,
    showBatch: true,
    showExpiry: true,
    showComposition: true,
    showHsn: true,
    showGstSummary: true,
    showAmountInWords: true,
    showUpiQr: true,
    showTerms: true,
    fontSize: 'M',
    showMarginGuides: false,
  },
};

export function createDefaultSettings(): PharmacySettings {
  return {
    id: 'default',
    pharmacyId: 'pharm-default-01',
    counterId: 'COUNTER-01',
    profile: {
      name: 'Pharmacy Bills',
      nameFontFamily: 'MODERN_SANS',
      address: '',
      phone: '',
      dlNo: '',
      gstin: '',
      stateCode: '',
      stateName: '',
      logoDataUrl: '',
      upiId: '',
      termsAndConditions:
        'Goods once sold can only be returned within 7 days with valid batch receipt.',
    },
    invoicePrefix: '',
    invoiceResetRule: 'DAILY',
    nearExpiryDays: 90,
    allowNegativeStock: false,
    enableLoyalty: false,
    defaultIgst: false,
    gstSlabsBps: [0, 500, 1200, 1800, 2800],
    roleDiscountCapsBps: {
      OWNER: 10000,
      PHARMACIST: 2500,
      CASHIER: 1500,
    },
    printers: {
      defaultFormat: 'THERMAL_80',
      autoPrintAfterSave: true,
      thermalWidthMm: 80,
      defaultPrinterNames: {
        THERMAL_80: 'POS-80 Thermal Printer',
        A5_LANDSCAPE: 'Counter Laser A5',
        A4_PORTRAIT: 'Office Laser A4',
      },
      lastUsedFormat: 'THERMAL_80',
      formatOptions: structuredClone(DEFAULT_FORMAT_OPTIONS),
    },
    activeUser: {
      id: 'user-default-0000',
      name: 'Admin',
      role: 'OWNER',
    },
    users: [
      {
        id: 'user-default-0000',
        userCode: '0000',
        email: '',
        name: 'Admin',
        role: 'OWNER',
        pin: '0000',
        isActive: true,
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}
