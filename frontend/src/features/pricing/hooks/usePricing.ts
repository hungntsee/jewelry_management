import { useQuery } from '@tanstack/react-query';
import { getCurrencies, getPriceTypes } from '../api/pricingApi';
export function useCurrencies() {
  return useQuery({
    queryKey: ['currencies'],
    queryFn: ({ signal }) => getCurrencies(signal),
    staleTime: Infinity,
  });
}
export function usePriceTypes() {
  return useQuery({
    queryKey: ['price-types'],
    queryFn: ({ signal }) => getPriceTypes(signal),
    staleTime: Infinity,
  });
}
