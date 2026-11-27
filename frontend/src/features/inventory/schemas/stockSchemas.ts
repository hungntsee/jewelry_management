import { z } from 'zod';
import { integerSchema, uuidSchema, versionSchema } from '../../../shared/schemas/contracts';

export const stockReceiptSchema = z.object({
  id: uuidSchema,
  variantId: uuidSchema,
  delta: integerSchema,
  resultingQuantity: integerSchema.refine((n) => n >= 0),
  reason: z.string(),
  createdAt: z.iso.datetime({ offset: true }),
});
export const pendingStockSchema = z.object({
  key: uuidSchema,
  productId: uuidSchema,
  version: versionSchema,
  body: z.object({
    variantId: uuidSchema,
    delta: z
      .number()
      .int()
      .min(-2147483648)
      .max(2147483647)
      .refine((n) => n !== 0),
    reason: z.string().trim().min(1).max(250),
  }),
});
export const stockFormSchema = z.object({
  variantId: uuidSchema,
  direction: z.enum(['add', 'remove']),
  quantity: z
    .string()
    .regex(/^\d+$/, 'Enter a whole quantity.')
    .refine(
      (n) => /^\d+$/.test(n) && n.length <= 10 && BigInt(n) > 0n && BigInt(n) <= 2147483647n,
      'Use a quantity from 1 to 2,147,483,647.',
    ),
  reason: z.string().trim().min(1, 'Enter a reason.').max(250),
});
