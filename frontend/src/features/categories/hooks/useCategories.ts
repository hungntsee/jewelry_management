import { useQuery } from '@tanstack/react-query';
import { getCategories } from '../api/categoryApi';

export function useCategories() {
  return useQuery({
    queryKey: ['categories'],
    queryFn: ({ signal }) => getCategories(signal),
    staleTime: 300000,
  });
}
