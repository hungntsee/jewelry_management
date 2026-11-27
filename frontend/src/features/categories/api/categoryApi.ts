import { z } from 'zod';
import { request } from '../../../shared/api/client';
import { collectPages } from '../../../shared/api/pagination';
import { pageSchema, referenceSchema } from '../../../shared/schemas/contracts';

export function getCategories(signal?: AbortSignal) {
  return collectPages((cursor) =>
    request('/categories', pageSchema(referenceSchema), {
      params: { limit: 100, activeOnly: false, ...(cursor ? { cursor } : {}) },
      signal,
    }),
  );
}
export function getCategory(id: string) {
  return request(`/categories/${id}`, referenceSchema);
}
export function createCategory(name: string) {
  return request('/categories', referenceSchema, { method: 'POST', body: { name } });
}
export function updateCategory(id: string, version: string, name: string) {
  return request(`/categories/${id}`, referenceSchema, { method: 'PUT', version, body: { name } });
}
export function setCategoryStatus(id: string, version: string, isActive: boolean) {
  return request(`/categories/${id}/status`, referenceSchema, {
    method: 'PATCH',
    version,
    body: { isActive },
  });
}
export function deleteCategory(id: string, version: string) {
  return request(`/categories/${id}`, z.undefined(), { method: 'DELETE', version });
}
