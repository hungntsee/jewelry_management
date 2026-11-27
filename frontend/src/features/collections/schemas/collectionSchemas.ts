import { z } from 'zod';
import { nameInputSchema } from '../../../shared/schemas/contracts';

export const collectionInputSchema = nameInputSchema.extend({
  imageUrl: z
    .string()
    .trim()
    .max(2048, 'Use no more than 2048 characters.')
    .refine(
      (value) => !value || (/^https?:\/\//i.test(value) && z.url().safeParse(value).success),
      'Enter an HTTP or HTTPS image URL.',
    ),
});
