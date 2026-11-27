import { z } from 'zod';
import { isLosslessNumber, parse, stringify } from 'lossless-json';
import {
  exactNumberSchema,
  integerSchema,
  namedValueSchema,
  uuidSchema,
  versionSchema,
} from '../../../shared/schemas/contracts';
import { validAmount } from '../../../shared/utils/money';

export const priceSchema = z.object({
  currencyCode: z.literal('USD'),
  priceTypeCode: z.enum(['selling', 'list']),
  amount: exactNumberSchema,
});
export const variantSchema = z.object({
  id: uuidSchema,
  sku: z.string(),
  sizeCode: z.string(),
  stockOnHand: integerSchema.refine((n) => n >= 0),
  prices: z.array(priceSchema),
});
export const imageSchema = z.object({
  id: uuidSchema,
  url: z.string(),
  altText: z.string().nullable(),
  sortOrder: integerSchema.refine((n) => n >= 0),
});
export const productSummarySchema = z.object({
  id: uuidSchema,
  productCode: z.string(),
  name: z.string(),
  categoryId: uuidSchema,
  coverImageUrl: z.string().nullable(),
  variantId: uuidSchema.nullable(),
  sku: z.string().nullable(),
  prices: z.array(priceSchema),
  isVisible: z.boolean(),
  isAvailable: z.boolean(),
  version: versionSchema,
});
export const productDetailSchema = z.object({
  id: uuidSchema,
  productCode: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  information: z.record(z.string(), z.unknown()),
  category: namedValueSchema,
  materials: z.array(namedValueSchema),
  collections: z.array(namedValueSchema).max(1),
  variants: z.array(variantSchema),
  images: z.array(imageSchema),
  isVisible: z.boolean(),
  isAvailable: z.boolean(),
  version: versionSchema,
  createdAt: z.iso.datetime({ offset: true }),
  updatedAt: z.iso.datetime({ offset: true }),
});

const code = z
  .string()
  .trim()
  .min(1, 'Enter a code.')
  .max(64)
  .regex(/^[a-z0-9][a-z0-9._-]*$/i, 'Use letters, numbers, dots, underscores or hyphens.');
const wholeQuantity = z
  .string()
  .regex(/^\d+$/, 'Enter a whole quantity.')
  .refine(
    (v) => /^\d+$/.test(v) && v.length <= 10 && BigInt(v) <= 2147483647n,
    'Quantity is too large.',
  );
const amount = () =>
  z
    .string()
    .refine(
      (v) => validAmount(v, 'USD'),
      'Enter a positive USD amount with up to two decimals below 100,000,000,000,000.',
    );
export const variantFormSchema = z
  .object({
    id: uuidSchema.optional(),
    sku: code,
    sizeCode: z.string().trim().min(1, 'Enter a size.').max(32),
    stockOnHand: z.number().int().nonnegative(),
    initialQuantity: z.string(),
    sellingUsd: amount(),
    listUsd: z.string(),
  })
  .superRefine((value, ctx) => {
    if (!value.id && !wholeQuantity.safeParse(value.initialQuantity).success)
      ctx.addIssue({
        code: 'custom',
        path: ['initialQuantity'],
        message: 'Use a whole quantity from 0 to 2,147,483,647.',
      });
    if (value.listUsd) {
      if (!validAmount(value.listUsd, 'USD'))
        ctx.addIssue({
          code: 'custom',
          path: ['listUsd'],
          message: 'Enter a USD list price with up to two decimals.',
        });
    }
  });

export function jsonDepth(value: unknown): number {
  if (value === null || typeof value !== 'object' || isLosslessNumber(value)) return 0;
  return 1 + Math.max(0, ...Object.values(value).map(jsonDepth));
}
export function parseInformation(value: string) {
  const parsed = parse(value);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || isLosslessNumber(parsed))
    throw new Error('Information must be a JSON object.');
  if (new TextEncoder().encode(stringify(parsed)).length > 8192)
    throw new Error('Information must be at most 8192 UTF-8 bytes.');
  if (jsonDepth(parsed) > 14) throw new Error('Information has too many nested levels.');
  return parsed;
}
export const productFormSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter a product name.').max(200),
    productCode: code,
    description: z.string().max(4000),
    categoryId: z.uuid({ error: 'Select a category.' }),
    materialIds: z.array(uuidSchema).min(1, 'Select at least one material.').max(10),
    collectionIds: z.array(uuidSchema).max(1, 'Select one collection.'),
    information: z.string().superRefine((value, ctx) => {
      try {
        parseInformation(value);
      } catch (error) {
        ctx.addIssue({
          code: 'custom',
          message: error instanceof Error ? error.message : 'Enter valid JSON.',
        });
      }
    }),
    variants: z.array(variantFormSchema).min(1, 'Add at least one size.').max(50),
    images: z
      .array(
        z.object({
          url: z
            .string()
            .trim()
            .max(2048)
            .refine((value) => {
              try {
                return ['http:', 'https:'].includes(new URL(value).protocol);
              } catch {
                return false;
              }
            }, 'Enter an absolute HTTP or HTTPS image URL.'),
          altText: z.string().max(200),
        }),
      )
      .max(10),
  })
  .superRefine((value, ctx) => {
    for (const field of ['sku', 'sizeCode'] as const) {
      const codes = value.variants.map((v) => v[field].trim().toUpperCase());
      if (new Set(codes).size !== codes.length)
        ctx.addIssue({
          code: 'custom',
          path: ['variants'],
          message: field === 'sku' ? 'Each SKU must be unique.' : 'Each size must be unique.',
        });
    }
    if (
      value.variants.length > 1 &&
      value.variants.some((v) => v.sizeCode.trim().toUpperCase() === 'ONE_SIZE')
    )
      ctx.addIssue({
        code: 'custom',
        path: ['variants'],
        message: 'ONE_SIZE must be the only variant.',
      });
  });
