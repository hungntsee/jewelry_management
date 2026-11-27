import { useParams, useSearchParams } from 'react-router-dom';
import { useProduct } from '../features/products/hooks/useProducts';
import { ProductForm } from '../features/products/components/ProductForm';
import { ErrorPanel, LoadingState } from '../shared/ui/Feedback';
import { uuidSchema } from '../shared/schemas/contracts';
import { useCollection } from '../features/collections/hooks/useCollections';
import { NotFound } from '../shared/ui/NotFound';

export function Component() {
  const { productId } = useParams();
  const query = useProduct(productId || '');
  const [params] = useSearchParams();
  const collectionId = productId ? '' : params.get('collectionId') || '';
  const collection = useCollection(collectionId);
  if (!productId) {
    if (collectionId && !uuidSchema.safeParse(collectionId).success) return <NotFound />;
    if (collectionId && collection.isPending) return <LoadingState />;
    if (collectionId && collection.isError && !collection.data)
      return <ErrorPanel error={collection.error} onRetry={() => void collection.refetch()} />;
    return (
      <>
        {collectionId && collection.isError && (
          <div className="mb-6">
            <ErrorPanel error={collection.error} onRetry={() => void collection.refetch()} />
          </div>
        )}
        <ProductForm key={collectionId || 'new'} initialCollectionId={collectionId || undefined} />
      </>
    );
  }
  if (!uuidSchema.safeParse(productId).success) return <NotFound />;
  if (query.isPending) return <LoadingState />;
  if (query.isError && !query.data)
    return <ErrorPanel error={query.error} onRetry={() => void query.refetch()} />;
  return (
    <>
      {query.isError && (
        <div className="mb-6">
          <ErrorPanel error={query.error} onRetry={() => void query.refetch()} />
        </div>
      )}
      <ProductForm key={productId} product={query.data} />
    </>
  );
}
