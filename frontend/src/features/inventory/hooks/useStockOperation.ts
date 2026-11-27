import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, isUncertain } from '../../../shared/api/errors';
import { adjustStock } from '../api/stockApi';
import { clearPendingStock, loadPendingStock, persistPendingStock } from '../utils/pendingStock';
import type { PendingStock, StockFormValues, StockReceipt } from '../types/stock';
import type { ProductDetail } from '../../products/types/product';

export function useStockOperation(productId: string) {
  const [initial] = useState(() => {
    try {
      return { pending: loadPendingStock(productId), error: null as unknown };
    } catch {
      return {
        pending: null,
        error: new ApiError(
          'Pending stock data could not be read. Review the history before clearing it.',
          0,
          'pending_storage_error',
        ),
      };
    }
  });
  const [pending, setPending] = useState(initial.pending);
  const [storageError, setStorageError] = useState(initial.error);
  const [receipt, setReceipt] = useState<StockReceipt | null>(null);
  const lock = useRef(false);
  const client = useQueryClient();
  const mutation = useMutation({ mutationFn: adjustStock, retry: false });
  function clear() {
    try {
      clearPendingStock(productId);
      setPending(null);
      setStorageError(null);
    } catch {
      setStorageError(
        new ApiError(
          'The update was confirmed, but its local pending record could not be cleared. Retrying uses the same operation.',
          0,
          'pending_storage_error',
        ),
      );
    }
  }
  async function execute(operation: PendingStock) {
    if (lock.current)
      throw new ApiError('A stock request is already in progress.', 400, 'operation_in_progress');
    lock.current = true;
    try {
      const result = await mutation.mutateAsync(operation);
      setReceipt(result);
      clear();
      void client.invalidateQueries({ queryKey: ['products'] });
      void client.invalidateQueries({ queryKey: ['inventory', productId] });
      return result;
    } catch (error) {
      if (!isUncertain(error)) clear();
      throw error;
    } finally {
      lock.current = false;
    }
  }
  async function submit(product: ProductDetail, values: StockFormValues) {
    if (pending || storageError || lock.current)
      throw new ApiError(
        'Resolve the pending stock operation before starting another.',
        400,
        'pending_operation',
      );
    const variant = product.variants.find((v) => v.id === values.variantId);
    const delta = Number(values.quantity) * (values.direction === 'remove' ? -1 : 1);
    if (
      !variant ||
      !Number.isSafeInteger(delta) ||
      delta === 0 ||
      delta < -2147483648 ||
      delta > 2147483647
    )
      throw new ApiError(
        'Choose an available size and a valid whole quantity.',
        400,
        'invalid_stock',
      );
    const result = variant.stockOnHand + delta;
    if (result < 0 || result > 2147483647)
      throw new ApiError(
        'This adjustment would put stock outside its allowed range.',
        400,
        'invalid_stock_change',
      );
    const operation: PendingStock = {
      productId,
      key: crypto.randomUUID(),
      version: product.version,
      body: { variantId: values.variantId, delta, reason: values.reason.trim() },
    };
    try {
      persistPendingStock(operation);
    } catch {
      throw new ApiError(
        'The operation could not be saved locally. No stock request was sent.',
        400,
        'pending_storage_error',
      );
    }
    setPending(operation);
    return execute(operation);
  }
  return {
    pending,
    storageError,
    receipt,
    busy: mutation.isPending,
    submit,
    retry: () =>
      pending
        ? execute(pending)
        : Promise.reject(new ApiError('No pending operation was found.', 400)),
    clearUnreadable: clear,
  };
}
