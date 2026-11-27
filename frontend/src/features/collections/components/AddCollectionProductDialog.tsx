import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useProducts } from '../../products/hooks/useProducts';
import { addProductToCollection, getProduct } from '../../products/api/productApi';
import type { ProductDetail } from '../../products/types/product';
import type { Collection } from '../types/collection';
import { isConflict, isUncertain } from '../../../shared/api/errors';
import { Button } from '../../../shared/ui/Button';
import { EmptyState, ErrorPanel, LoadingState } from '../../../shared/ui/Feedback';
import { Modal } from '../../../shared/ui/Modal';
import { ProductImage } from '../../../shared/ui/ProductImage';
import { useNotice } from '../../../shared/ui/NoticeProvider';

export function AddCollectionProductDialog({
  collection,
  onClose,
}: {
  collection: Collection;
  onClose: () => void;
}) {
  const products = useProducts({}, false);
  const client = useQueryClient();
  const notice = useNotice();
  const controller = useRef<AbortController | null>(null);
  const [selected, setSelected] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const items = products.data?.pages.flatMap((page) => page.items) || [];
  const alreadyAssigned = selected?.collections.some((item) => item.id === collection.id);
  const needsReview = error != null && (isConflict(error) || isUncertain(error));
  useEffect(() => () => controller.current?.abort(), []);

  async function choose(id: string) {
    controller.current?.abort();
    const read = new AbortController();
    controller.current = read;
    setLoading(true);
    setError(null);
    try {
      const product = await getProduct(id, false, read.signal);
      if (!read.signal.aborted) {
        setSelected(product);
        if (product.collections.some((item) => item.id === collection.id))
          void client.invalidateQueries({ queryKey: ['products', 'list'] });
      }
    } catch (failure) {
      if (!read.signal.aborted) setError(failure);
    } finally {
      if (!read.signal.aborted) setLoading(false);
    }
  }

  return (
    <Modal open title={`Add product to ${collection.name}`} onClose={onClose} dismissible={!busy}>
      <p className="text-sm text-muted">
        Choose an existing product. Its prices, sizes and stock will be kept. An existing collection
        assignment will be replaced.
      </p>
      {products.isPending ? (
        <LoadingState label="Loading products" />
      ) : products.isError && !products.data ? (
        <ErrorPanel error={products.error} onRetry={() => void products.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No products available"
          description="Create a product first, then add it to this collection."
        />
      ) : (
        <div className="space-y-3">
          <ul className="max-h-64 space-y-2 overflow-y-auto p-1" aria-label="Available products">
            {items.map((product) => (
              <li key={product.id}>
                <button
                  type="button"
                  disabled={busy || loading}
                  className={`flex min-h-16 w-full items-center gap-3 rounded-control border p-3 text-left disabled:opacity-50 ${selected?.id === product.id ? 'border-brand bg-brand/5' : 'border-line hover:bg-canvas'}`}
                  aria-pressed={selected?.id === product.id}
                  onClick={() => {
                    setSelected(null);
                    void choose(product.id);
                  }}
                >
                  <ProductImage url={product.coverImageUrl} alt="" className="size-12 shrink-0" />
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold">{product.name}</span>
                    <span className="mt-1 block text-xs text-muted">{product.productCode}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {products.isError && (
            <ErrorPanel error={products.error} onRetry={() => void products.refetch()} />
          )}
          {products.hasNextPage && (
            <Button
              variant="secondary"
              busy={products.isFetchingNextPage}
              disabled={busy}
              onClick={() => void products.fetchNextPage()}
            >
              Load more products
            </Button>
          )}
        </div>
      )}
      {loading && (
        <p role="status" className="text-sm text-muted">
          Loading product details…
        </p>
      )}
      {selected && (
        <div className="space-y-2 text-sm">
          <p className="font-semibold">{selected.name}</p>
          {alreadyAssigned ? (
            <p className="text-success">Already in this collection.</p>
          ) : (
            <p className="text-muted">
              Current collection:{' '}
              {selected.collections.map((item) => item.name).join(', ') || 'None'}
            </p>
          )}
        </div>
      )}
      {error != null && <ErrorPanel error={error} />}
      {selected && needsReview && (
        <div className="space-y-3 text-sm">
          <p>Check the saved product before trying again.</p>
          <Button variant="secondary" busy={loading} onClick={() => void choose(selected.id)}>
            Check saved product
          </Button>
        </div>
      )}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" disabled={busy} onClick={onClose}>
          Cancel
        </Button>
        <Button
          busy={busy}
          disabled={!selected || loading || alreadyAssigned || needsReview}
          onClick={async () => {
            if (!selected) return;
            setBusy(true);
            setError(null);
            try {
              const saved = await addProductToCollection(selected, collection.id);
              client.setQueryData(['products', 'detail', false, saved.id], saved);
              await client.invalidateQueries({ queryKey: ['products'] });
              notice('Product added to collection.');
              onClose();
            } catch (failure) {
              setError(failure);
            } finally {
              setBusy(false);
            }
          }}
        >
          Add product
        </Button>
      </div>
    </Modal>
  );
}
