import { isLosslessNumber } from 'lossless-json';
import { z } from 'zod';

export const uuidSchema = z.uuid();
export const integerSchema = z.preprocess(
  (value) => (isLosslessNumber(value) ? Number(value.value) : value),
  z.number().int().min(-2147483648).max(2147483647),
);
export const exactNumberSchema = z.preprocess(
  (value) => (isLosslessNumber(value) ? value.value : value),
  z
    .string()
    .regex(/^\d+(?:\.\d+)?$/)
    .transform((value) =>
      value.includes('.') ? value.replace(/0+$/, '').replace(/\.$/, '') : value,
    ),
);
export const versionSchema = z.preprocess(
  (value) => (isLosslessNumber(value) ? value.value : value),
  z
    .string()
    .regex(/^[1-9]\d*$/)
    .refine(
      (value) => /^[1-9]\d*$/.test(value) && BigInt(value) <= 9223372036854775807n,
      'Invalid resource version.',
    ),
);
export const namedValueSchema = z.object({ id: uuidSchema, name: z.string() });
export const referenceSchema = namedValueSchema.extend({
  isActive: z.boolean(),
  version: versionSchema,
});
export const collectionSchema = namedValueSchema.extend({
  imageUrl: z.string().nullable().default(null),
});
export const nameInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(100, 'Use no more than 100 characters.'),
});

export function pageSchema<T extends z.ZodType>(item: T) {
  return z
    .object({
      items: z.array(item),
      pageSize: integerSchema.refine((n) => n >= 1 && n <= 100),
      nextCursor: uuidSchema.nullable(),
      hasMore: z.boolean(),
    })
    .refine(
      (page) => !page.hasMore || (page.nextCursor !== null && page.items.length > 0),
      'Invalid page cursor.',
    );
}
