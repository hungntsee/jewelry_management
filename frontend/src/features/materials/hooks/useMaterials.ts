import { useQuery } from '@tanstack/react-query';
import { getMaterials } from '../api/materialApi';

export function useMaterials() {
  return useQuery({
    queryKey: ['materials'],
    queryFn: ({ signal }) => getMaterials(signal),
    staleTime: 300000,
  });
}
