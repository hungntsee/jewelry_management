import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useCollection } from '../features/collections/hooks/useCollections';
import { ProductWorkspace } from '../features/products/components/ProductWorkspace';
import { AddCollectionProductDialog } from '../features/collections/components/AddCollectionProductDialog';
import { Button } from '../shared/ui/Button';
import { ErrorPanel, LoadingState } from '../shared/ui/Feedback';
import { NotFound } from '../shared/ui/NotFound';
import { ApiError } from '../shared/api/errors';
import { uuidSchema } from '../shared/schemas/contracts';

export function Component() {
  const { collectionId = '' } = useParams();
  const query = useCollection(collectionId);
  const [adding, setAdding] = useState(false);
  if (!uuidSchema.safeParse(collectionId).success) return <NotFound />;
  if (query.isPending) return <LoadingState />;
  if (query.isError && !query.data)
    return query.error instanceof ApiError && query.error.status === 404 ? (
      <NotFound />
    ) : (
      <ErrorPanel error={query.error} onRetry={() => void query.refetch()} />
    );
  return (
    <>
      {query.isError && (
        <div className="mb-6">
          <ErrorPanel error={query.error} onRetry={() => void query.refetch()} />
        </div>
      )}
      <ProductWorkspace
        key={collectionId}
        collection={query.data}
        actions={
          <Button disabled={query.isError} onClick={() => setAdding(true)}>
            <Plus size={18} aria-hidden="true" />
            Add product
          </Button>
        }
      />
      {adding && (
        <AddCollectionProductDialog collection={query.data} onClose={() => setAdding(false)} />
      )}
    </>
  );
}
