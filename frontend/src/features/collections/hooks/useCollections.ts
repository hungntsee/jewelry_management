import { useQuery } from '@tanstack/react-query';
import { uuidSchema } from '../../../shared/schemas/contracts';
import { getCollection, getCollections } from '../api/collectionApi';

export function useCollections() {
  return useQuery({
    queryKey: ['collections'],
    queryFn: ({ signal }) => getCollections(signal),
    staleTime: 300000,
  });
}

export function useCollection(id: string) {
  return useQuery({
    queryKey: ['collections', id],
    queryFn: ({ signal }) => getCollection(id, signal),
    enabled: uuidSchema.safeParse(id).success,
  });
}
