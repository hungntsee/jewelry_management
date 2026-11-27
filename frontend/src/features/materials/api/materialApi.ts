import { z } from 'zod';
import { request } from '../../../shared/api/client';
import { collectPages } from '../../../shared/api/pagination';
import { pageSchema, referenceSchema } from '../../../shared/schemas/contracts';

export function getMaterials(signal?: AbortSignal) {
  return collectPages((cursor) =>
    request('/materials', pageSchema(referenceSchema), {
      params: { limit: 100, activeOnly: false, ...(cursor ? { cursor } : {}) },
      signal,
    }),
  );
}
export function getMaterial(id: string) {
  return request(`/materials/${id}`, referenceSchema);
}
export function createMaterial(name: string) {
  return request('/materials', referenceSchema, { method: 'POST', body: { name } });
}
export function updateMaterial(id: string, version: string, name: string) {
  return request(`/materials/${id}`, referenceSchema, { method: 'PUT', version, body: { name } });
}
export function setMaterialStatus(id: string, version: string, isActive: boolean) {
  return request(`/materials/${id}/status`, referenceSchema, {
    method: 'PATCH',
    version,
    body: { isActive },
  });
}
export function deleteMaterial(id: string, version: string) {
  return request(`/materials/${id}`, z.undefined(), { method: 'DELETE', version });
}
