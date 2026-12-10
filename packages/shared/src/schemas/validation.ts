import { z } from 'zod';

export const drugScheduleSchema = z.enum(['OTC', 'H', 'H1', 'NARCOTIC']);
export const discountModeSchema = z.enum(['PER_ITEM', 'FLAT_PERCENT', 'FLAT_AMOUNT']);
export const paymentModeSchema = z.enum(['CASH', 'UPI', 'CARD', 'CREDIT', 'SPLIT']);
export const expenseCategorySchema = z.enum([
  'RENT',
  'SALARY',
  'ELECTRICITY',
  'TRANSPORT',
  'MISC',
  'CUSTOM',
]);

export const itemFormSchema = z.object({
  name: z.string().trim().min(2, 'Medicine name is required'),
  composition: z.string().trim().min(2, 'Salt/composition is required'),
  manufacturer: z.string().trim().min(1, 'Manufacturer is required'),
  category: z.string().trim().default('General'),
  hsnCode: z.string().trim().min(4).max(8).default('3004'),
  gstRateBps: z.number().int().min(0).max(2800),
  schedule: drugScheduleSchema,
  packSize: z.number().int().min(1).max(1000),
  packUnitLabel: z.string().trim().min(1).default('Strip'),
  looseUnitLabel: z.string().trim().min(1).default('Tab'),
  barcodes: z.array(z.string().trim()).default([]),
  rackLocation: z.string().trim().default('Rack A-1'),
  reorderLevelUnits: z.number().int().min(0).default(20),
  defaultDiscountBps: z.number().int().min(0).max(10000).default(0),
  isRefrigerated: z.boolean().default(false),
  isNonReturnable: z.boolean().default(false),
});

export const expenseFormSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date (YYYY-MM-DD)'),
  category: expenseCategorySchema,
  customCategory: z.string().trim().optional(),
  amountRupees: z.number().positive('Amount must be greater than 0'),
  paymentMode: z.enum(['CASH', 'UPI', 'CARD', 'BANK']),
  note: z.string().trim().min(1, 'Note is required'),
  attachmentName: z.string().optional(),
});

export const syncOutboxItemSchema = z.object({
  id: z.string().min(1),
  idempotencyKey: z.string().min(1),
  entityType: z.enum([
    'INVOICE',
    'STOCK_MOVEMENT',
    'CUSTOMER',
    'CUSTOMER_LEDGER',
    'EXPENSE',
    'ITEM',
    'BATCH',
    'RETURN',
    'SETTINGS',
  ]),
  entityId: z.string().min(1),
  payload: z.unknown(),
  createdAt: z.string(),
});

export const syncPushRequestSchema = z.object({
  counterId: z.string().min(1),
  events: z.array(syncOutboxItemSchema).min(1),
});
