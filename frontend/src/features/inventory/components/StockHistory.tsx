import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { getStockHistory, getStockReceipt } from '../api/stockApi';
import type { ProductDetail } from '../../products/types/product';
import type { StockReceipt } from '../types/stock';
import { Button } from '../../../shared/ui/Button';
import { EmptyState, ErrorPanel, LoadingState } from '../../../shared/ui/Feedback';
import { Modal } from '../../../shared/ui/Modal';

export function ReceiptDetails({ receipt }: { receipt: StockReceipt }) {
  return (
    <dl className="space-y-4 text-sm">
      <div className="flex justify-between gap-4">
        <dt className="text-muted">Change</dt>
        <dd className="font-semibold tabular-nums">
          {receipt.delta > 0 ? '+' : ''}
          {receipt.delta}
        </dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-muted">Resulting stock</dt>
        <dd className="font-semibold tabular-nums">{receipt.resultingQuantity}</dd>
      </div>
      <div>
        <dt className="text-muted">Reason</dt>
        <dd className="mt-1 break-words">{receipt.reason}</dd>
      </div>
      <div>
        <dt className="text-muted">Recorded</dt>
        <dd className="mt-1">{new Date(receipt.createdAt).toLocaleString()}</dd>
      </div>
    </dl>
  );
}
export function StockHistory({
  productId,
  product,
}: {
  productId: string;
  product?: ProductDetail;
}) {
  const [variantId, setVariantId] = useState('');
  const [selected, setSelected] = useState<StockReceipt | null>(null);
  const [error, setError] = useState<unknown>(null);
  const query = useInfiniteQuery({
    queryKey: ['inventory', productId, variantId],
    queryFn: ({ pageParam, signal }) => getStockHistory(productId, variantId, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page) => (page.hasMore ? (page.nextCursor ?? undefined) : undefined),
  });
  const records = query.data?.pages.flatMap((page) => page.items) || [];
  const size = (id: string) =>
    product?.variants.find((v) => v.id === id)?.sizeCode || 'Removed size';
  return (
    <section className="panel space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="section-title">Stock history</h2>
        <label className="flex items-center gap-3 text-sm">
          <span>Size</span>
          <select
            className="field-control w-auto"
            value={variantId}
            onChange={(event) => setVariantId(event.target.value)}
          >
            <option value="">All sizes</option>
            {product?.variants.map((v) => (
              <option key={v.id} value={v.id}>
                {v.sizeCode}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error != null && <ErrorPanel error={error} />}
      {query.isPending ? (
        <LoadingState />
      ) : query.isError && !query.data ? (
        <ErrorPanel error={query.error} onRetry={() => void query.refetch()} />
      ) : records.length === 0 ? (
        <EmptyState
          title="No stock adjustments"
          description="Saved adjustments will appear here."
        />
      ) : (
        <>
          <div className="table-shell">
            <table className="data-table">
              <thead>
                <tr>
                  <th scope="col">Recorded</th>
                  <th scope="col">Size</th>
                  <th scope="col">Change</th>
                  <th scope="col">Result</th>
                  <th scope="col">Receipt</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id}>
                    <td className="whitespace-nowrap">{new Date(r.createdAt).toLocaleString()}</td>
                    <td>{size(r.variantId)}</td>
                    <td className="tabular-nums">
                      {r.delta > 0 ? '+' : ''}
                      {r.delta}
                    </td>
                    <td className="tabular-nums">{r.resultingQuantity}</td>
                    <td>
                      <Button
                        variant="quiet"
                        onClick={async () => {
                          try {
                            setError(null);
                            setSelected(await getStockReceipt(productId, r.id));
                          } catch (failure) {
                            setError(failure);
                          }
                        }}
                      >
                        View receipt
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {query.isError && <ErrorPanel error={query.error} onRetry={() => void query.refetch()} />}
          {query.hasNextPage && (
            <Button
              variant="secondary"
              busy={query.isFetchingNextPage}
              onClick={() => void query.fetchNextPage()}
            >
              Load more history
            </Button>
          )}
        </>
      )}
      <Modal open={selected !== null} title="Stock receipt" onClose={() => setSelected(null)}>
        {selected && <ReceiptDetails receipt={selected} />}
      </Modal>
    </section>
  );
}
