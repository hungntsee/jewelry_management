import { useSearchParams } from 'react-router-dom';
import { useMemo } from 'react';
import { z } from 'zod';
import { compareAmounts } from '../../../shared/utils/money';
import type { Currency } from '../../../shared/utils/money';
import type { ProductFilters } from '../types/product';

export const filterSchema = z
  .object({
    categoryId: z.union([z.literal(''), z.uuid()]),
    materialId: z.union([z.literal(''), z.uuid()]),
    collectionId: z.union([z.literal(''), z.uuid()]),
    minPrice: z.string(),
    maxPrice: z.string(),
    currency: z.literal('USD'),
    visibility: z.enum(['', 'true', 'false']),
  })
  .superRefine((v, ctx) => {
    for (const key of ['minPrice', 'maxPrice'] as const) {
      const value = v[key];
      const valid = /^\d+(?:\.\d{1,2})?$/;
      if (value && (!valid.test(value) || value.length > 18))
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: 'Enter a nonnegative amount in the selected currency.',
        });
    }
    if (
      v.minPrice &&
      v.maxPrice &&
      /^\d+(?:\.\d{1,2})?$/.test(v.minPrice) &&
      /^\d+(?:\.\d{1,2})?$/.test(v.maxPrice) &&
      v.minPrice.length <= 18 &&
      v.maxPrice.length <= 18 &&
      compareAmounts(v.minPrice, v.maxPrice) > 0
    )
      ctx.addIssue({
        code: 'custom',
        path: ['maxPrice'],
        message: 'Maximum must be at least the minimum.',
      });
  });
export type FilterValues = z.infer<typeof filterSchema>;

export function readFilters(params: URLSearchParams, publicCatalog: boolean): FilterValues {
  return {
    categoryId: params.get('categoryId') || '',
    materialId: params.get('materialId') || '',
    collectionId: params.get('collectionId') || '',
    minPrice:
      params.has('currency') && params.get('currency') !== 'USD'
        ? ''
        : params.get('minPrice') || '',
    maxPrice:
      params.has('currency') && params.get('currency') !== 'USD'
        ? ''
        : params.get('maxPrice') || '',
    currency: 'USD',
    visibility:
      !publicCatalog && ['true', 'false'].includes(params.get('isVisible') || '')
        ? (params.get('isVisible') as 'true' | 'false')
        : '',
  };
}
export function apiFilters(values: FilterValues, publicCatalog: boolean): ProductFilters {
  return {
    ...(values.categoryId ? { categoryId: values.categoryId } : {}),
    ...(values.materialId ? { materialId: values.materialId } : {}),
    ...(values.collectionId ? { collectionId: values.collectionId } : {}),
    ...(values.minPrice ? { minPrice: values.minPrice } : {}),
    ...(values.maxPrice ? { maxPrice: values.maxPrice } : {}),
    currency: values.currency,
    ...(!publicCatalog && values.visibility ? { isVisible: values.visibility === 'true' } : {}),
  };
}
export function useProductFilters(publicCatalog: boolean, collectionId?: string) {
  const [params, setParams] = useSearchParams();
  const values = useMemo(
    () => ({ ...readFilters(params, publicCatalog), ...(collectionId ? { collectionId } : {}) }),
    [params, publicCatalog, collectionId],
  );
  const valid = filterSchema.safeParse(values).success;
  const apply = (next: FilterValues) => {
    const query = new URLSearchParams();
    Object.entries(
      apiFilters({ ...next, ...(collectionId ? { collectionId } : {}) }, publicCatalog),
    ).forEach(([key, value]) => {
      if (key !== 'currency') query.set(key, String(value));
    });
    setParams(query);
  };
  return {
    values,
    filters: apiFilters(values, publicCatalog),
    valid,
    apply,
    reset: () => setParams(new URLSearchParams()),
    currency: values.currency as Currency,
  };
}
