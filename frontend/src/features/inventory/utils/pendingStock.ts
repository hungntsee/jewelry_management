import { pendingStockSchema } from '../schemas/stockSchemas';
import type { PendingStock } from '../types/stock';

export const pendingKey = (productId: string) => `jewelry.stock.${productId}`;
export function loadPendingStock(productId: string, storage: Storage = sessionStorage) {
  const raw = storage.getItem(pendingKey(productId));
  if (!raw) return null;
  const pending = pendingStockSchema.parse(JSON.parse(raw));
  if (pending.productId !== productId)
    throw new Error('Pending stock operation belongs to another product.');
  return pending;
}
export function persistPendingStock(operation: PendingStock, storage: Storage = sessionStorage) {
  storage.setItem(
    pendingKey(operation.productId),
    JSON.stringify(pendingStockSchema.parse(operation)),
  );
}
export function clearPendingStock(productId: string, storage: Storage = sessionStorage) {
  storage.removeItem(pendingKey(productId));
}
