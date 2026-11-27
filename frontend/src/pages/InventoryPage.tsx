import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useProduct } from '../features/products/hooks/useProducts';
import type { ProductDetail } from '../features/products/types/product';
import { useStockOperation } from '../features/inventory/hooks/useStockOperation';
import { StockAdjustmentForm } from '../features/inventory/components/StockAdjustmentForm';
import { ReceiptDetails, StockHistory } from '../features/inventory/components/StockHistory';
import { Button } from '../shared/ui/Button';
import { ErrorPanel, LoadingState } from '../shared/ui/Feedback';
import { NotFound } from '../shared/ui/NotFound';
import { Modal } from '../shared/ui/Modal';
import { uuidSchema } from '../shared/schemas/contracts';
import { useNotice } from '../shared/ui/NoticeProvider';

export function Component() {
  const { productId = '' } = useParams();
  if (!uuidSchema.safeParse(productId).success) return <NotFound />;
  return <InventoryWorkspace key={productId} productId={productId} />;
}
function InventoryWorkspace({ productId }: { productId: string }) {
  const query = useProduct(productId);
  const [snapshot, setSnapshot] = useState<ProductDetail | undefined>();
  const [review, setReview] = useState(false);
  const [clear, setClear] = useState(false);
  const [requiresRefresh, setRequiresRefresh] = useState(false);
  const [retryError, setRetryError] = useState<unknown>(null);
  const operation = useStockOperation(productId);
  const notice = useNotice();
  useEffect(() => {
    if (!snapshot && query.data) setSnapshot(query.data);
  }, [snapshot, query.data]);
  async function refresh() {
    const result = await query.refetch();
    if (result.isSuccess) {
      setSnapshot(result.data);
      setRequiresRefresh(false);
    } else setRequiresRefresh(true);
    return result.isSuccess;
  }
  async function confirmed() {
    notice('Stock adjustment confirmed.');
    setRequiresRefresh(true);
    await refresh();
  }
  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-heading">Inventory</h1>
          <p className="mt-2 text-muted">{snapshot?.name || 'Product stock and history'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={`/manage/products/${productId}`} className="btn btn-secondary">
            Product details
          </Link>
          <Button
            variant="secondary"
            disabled={operation.busy || !!operation.pending}
            onClick={() => setReview(true)}
          >
            Review latest stock
          </Button>
        </div>
      </header>
      {operation.pending && (
        <section className="panel mb-6 space-y-4 border-amber-300">
          <h2 className="section-title">
            {operation.busy ? 'Saving stock update' : 'Stock update not confirmed'}
          </h2>
          <p className="text-muted">
            {operation.busy
              ? 'Wait for confirmation before starting another update.'
              : 'This update may already have been saved. Retry checks the same operation without applying it twice.'}
          </p>
          <p className="text-sm">
            {operation.pending.body.delta > 0 ? 'Add' : 'Remove'}{' '}
            {Math.abs(operation.pending.body.delta)} · {operation.pending.body.reason}
          </p>
          <Button
            busy={operation.busy}
            onClick={async () => {
              setRetryError(null);
              try {
                await operation.retry();
                await confirmed();
              } catch (failure) {
                setRetryError(failure);
              }
            }}
          >
            Retry same update
          </Button>
        </section>
      )}
      {operation.storageError != null && (
        <div className="mb-6 space-y-3">
          <ErrorPanel error={operation.storageError} />
          {!operation.pending && (
            <Button variant="secondary" onClick={() => setClear(true)}>
              Review pending storage
            </Button>
          )}
        </div>
      )}
      {retryError != null && (
        <div className="mb-6">
          <ErrorPanel error={retryError} />
        </div>
      )}
      {operation.receipt && (
        <section className="panel mb-6 space-y-4 border-success/30" role="status">
          <h2 className="section-title">Adjustment confirmed</h2>
          <ReceiptDetails receipt={operation.receipt} />
        </section>
      )}
      {requiresRefresh && (
        <div className="mb-6 space-y-3">
          <p className="text-sm text-danger">
            Refresh current stock before starting another adjustment.
          </p>
          <Button variant="secondary" onClick={() => void refresh()}>
            Refresh current stock
          </Button>
        </div>
      )}
      {query.isError && snapshot && (
        <div className="mb-6">
          <ErrorPanel error={query.error} onRetry={() => void refresh()} />
        </div>
      )}
      {query.isPending ? (
        <LoadingState />
      ) : query.isError && !snapshot ? (
        <ErrorPanel error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        snapshot && (
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(300px,1fr)_minmax(0,2fr)]">
            <StockAdjustmentForm
              product={snapshot}
              disabled={requiresRefresh || !!operation.storageError || query.isError}
              pending={!!operation.pending}
              onSubmit={async (values) => {
                await operation.submit(snapshot, values);
                await confirmed();
              }}
            />
            <StockHistory productId={productId} product={snapshot} />
          </div>
        )
      )}
      <Modal open={review} title="Review current stock?" onClose={() => setReview(false)}>
        <p className="text-muted">
          Refresh the saved quantities before your next adjustment. Your reason and quantity inputs
          will be kept.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setReview(false)}>
            Keep current view
          </Button>
          <Button
            onClick={async () => {
              if (await refresh()) setReview(false);
            }}
          >
            Refresh stock
          </Button>
        </div>
        {query.isError && <ErrorPanel error={query.error} />}
      </Modal>
      <Modal open={clear} title="Clear local pending record?" onClose={() => setClear(false)}>
        <p className="text-muted">
          Only clear an unreadable record after verifying the previous operation in stock history.
          Clearing this record does not cancel a request already received by the server.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setClear(false)}>
            Keep record
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              operation.clearUnreadable();
              setClear(false);
            }}
          >
            I have verified the history
          </Button>
        </div>
      </Modal>
    </>
  );
}
