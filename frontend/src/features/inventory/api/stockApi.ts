import { request } from '../../../shared/api/client';
import { ApiError } from '../../../shared/api/errors';
import { pageSchema } from '../../../shared/schemas/contracts';
import { stockReceiptSchema } from '../schemas/stockSchemas';
import type { PendingStock } from '../types/stock';

export async function adjustStock(operation: PendingStock) {
  const receipt = await request(
    `/products/${operation.productId}/stock-adjustments`,
    stockReceiptSchema,
    { method: 'POST', version: operation.version, key: operation.key, body: operation.body },
  );
  if (
    receipt.id !== operation.key ||
    receipt.variantId !== operation.body.variantId ||
    receipt.delta !== operation.body.delta ||
    receipt.reason !== operation.body.reason
  )
    throw new ApiError(
      'The returned receipt did not match this stock operation. Retry the same operation to verify it.',
      200,
      'invalid_response',
    );
  return receipt;
}
export function getStockHistory(
  productId: string,
  variantId: string,
  cursor?: string,
  signal?: AbortSignal,
) {
  return request(`/products/${productId}/stock-adjustments`, pageSchema(stockReceiptSchema), {
    params: { limit: 20, ...(variantId ? { variantId } : {}), ...(cursor ? { cursor } : {}) },
    signal,
  });
}
export function getStockReceipt(productId: string, id: string) {
  return request(`/products/${productId}/stock-adjustments/${id}`, stockReceiptSchema);
}
