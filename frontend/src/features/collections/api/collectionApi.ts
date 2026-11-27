import { request } from '../../../shared/api/client';
import { collectPages } from '../../../shared/api/pagination';
import { collectionSchema, pageSchema } from '../../../shared/schemas/contracts';

export function getCollections(signal?: AbortSignal) {
  return collectPages((cursor) =>
    request('/collections', pageSchema(collectionSchema), {
      params: { limit: 100, ...(cursor ? { cursor } : {}) },
      signal,
    }),
  );
}
export function getCollection(id: string, signal?: AbortSignal) {
  return request(`/collections/${id}`, collectionSchema, { signal });
}
export function createCollection(name: string, imageUrl?: string) {
  return request('/collections', collectionSchema, {
    method: 'POST',
    body: { name, ...(imageUrl ? { imageUrl } : {}) },
  });
}
