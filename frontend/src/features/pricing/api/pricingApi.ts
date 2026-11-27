import { z } from 'zod';
import { request } from '../../../shared/api/client';
import { integerSchema } from '../../../shared/schemas/contracts';

export const currencySchema = z.object({
  code: z.literal('USD'),
  decimalPlaces: integerSchema.refine((n) => n >= 0),
});
export const priceTypeSchema = z.object({ code: z.enum(['selling', 'list']), name: z.string() });
export function getCurrencies(signal?: AbortSignal) {
  return request('/currencies', z.array(currencySchema), { signal });
}
export function getPriceTypes(signal?: AbortSignal) {
  return request('/price-types', z.array(priceTypeSchema), { signal });
}
