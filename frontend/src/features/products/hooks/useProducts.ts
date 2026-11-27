import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { uuidSchema } from '../../../shared/schemas/contracts';
import { getProduct, getProducts } from '../api/productApi';
import type { ProductFilters } from '../types/product';

export function useProducts(filters: ProductFilters, publicCatalog: boolean, enabled = true) {
  return useInfiniteQuery({
    queryKey: ['products', 'list', publicCatalog, filters],
    enabled,
    queryFn: ({ pageParam, signal }) => getProducts(filters, publicCatalog, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => (page.hasMore ? (page.nextCursor ?? undefined) : undefined),
  });
}
export function useProduct(id: string, publicCatalog = false) {
  return useQuery({
    queryKey: ['products', 'detail', publicCatalog, id],
    queryFn: ({ signal }) => getProduct(id, publicCatalog, signal),
    enabled: uuidSchema.safeParse(id).success,
  });
}
