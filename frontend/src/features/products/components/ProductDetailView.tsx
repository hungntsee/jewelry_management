import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { stringify } from 'lossless-json';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Eye, EyeOff, Pencil } from 'lucide-react';
import { useProduct } from '../hooks/useProducts';
import { deleteProduct, setVisibility } from '../api/productApi';
import { PriceDisplay } from './PriceDisplay';
import { ApiError, isConflict, isUncertain } from '../../../shared/api/errors';
import { uuidSchema } from '../../../shared/schemas/contracts';
import { ProductImage } from '../../../shared/ui/ProductImage';
import { Badge } from '../../../shared/ui/Badge';
import { Button } from '../../../shared/ui/Button';
import { EmptyState, ErrorPanel, LoadingState } from '../../../shared/ui/Feedback';
import { Modal } from '../../../shared/ui/Modal';
import { NotFound } from '../../../shared/ui/NotFound';
import { useNotice } from '../../../shared/ui/NoticeProvider';

function informationLabel(key: string) {
  const labels: Record<string, string> = {
    care: 'Care Instructions',
    stone: 'Stone',
    finish: 'Finish',
    stoneCarats: 'Stone (ct)',
    weightGrams: 'Weight (g)',
  };
  return (
    labels[key] ||
    key
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/[_-]+/g, ' ')
      .replace(/\b\w/g, (character) => character.toUpperCase())
  );
}

export function ProductDetailView({ publicCatalog }: { publicCatalog: boolean }) {
  const { productId = '' } = useParams();
  const [params] = useSearchParams();
  const currency = 'USD' as const;
  const query = useProduct(productId, publicCatalog);
  const client = useQueryClient();
  const notice = useNotice();
  const navigate = useNavigate();
  const [variantId, setVariantId] = useState(params.get('variantId') || '');
  const [imageIndex, setImageIndex] = useState(0);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState(false);
  if (!uuidSchema.safeParse(productId).success) return <NotFound />;
  if (query.isPending) return <LoadingState />;
  if (query.isError)
    return query.error instanceof ApiError && query.error.status === 404 ? (
      <NotFound />
    ) : (
      <ErrorPanel error={query.error} onRetry={() => void query.refetch()} />
    );
  const product = query.data;
  const variant = product.variants.find((item) => item.id === variantId) || product.variants[0];
  const image = product.images[imageIndex] || product.images[0];
  const canDelete = product.variants.every((item) => item.stockOnHand === 0);
  async function visibility() {
    setBusy(true);
    setError(null);
    try {
      const saved = await setVisibility(product.id, product.version, !product.isVisible);
      client.setQueryData(['products', 'detail', false, productId], saved);
      void client.invalidateQueries({ queryKey: ['products', 'list'] });
      void client.invalidateQueries({ queryKey: ['products', 'detail', true, productId] });
      notice(saved.isVisible ? 'Product shown in catalog.' : 'Product hidden from catalog.');
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={publicCatalog ? 'mx-auto max-w-[1440px] px-5 py-8 sm:px-8 lg:px-16' : ''}>
      <Link
        className="mb-6 inline-flex min-h-11 items-center gap-2 text-sm text-muted"
        to={publicCatalog ? '/catalog' : '/manage/products'}
      >
        <ArrowLeft size={16} aria-hidden="true" />
        Back to products
      </Link>
      {!publicCatalog && (
        <header className="page-header">
          <div>
            <h1 className="page-heading">{product.name}</h1>
            <p className="mt-2 text-muted">{product.productCode}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link className="btn btn-secondary" to={`/manage/products/${productId}/edit`}>
              <Pencil size={16} aria-hidden="true" />
              Edit product
            </Link>
            <Button
              busy={busy}
              disabled={error != null && (isConflict(error) || isUncertain(error))}
              onClick={() => void visibility()}
            >
              {product.isVisible ? <EyeOff size={18} /> : <Eye size={18} />}
              {product.isVisible ? 'Hide product' : 'Show product'}
            </Button>
            <Link className="btn btn-secondary" to={`/manage/products/${productId}/inventory`}>
              Manage stock
            </Link>
          </div>
        </header>
      )}
      {error != null && (
        <div className="mb-6 space-y-3">
          <ErrorPanel error={error} />
          {!removing && (
            <Button
              variant="secondary"
              onClick={async () => {
                const result = await query.refetch();
                if (result.isSuccess) setError(null);
              }}
            >
              Refresh saved product
            </Button>
          )}
        </div>
      )}
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
        <section className="min-w-0 space-y-4" aria-label="Product images">
          <ProductImage
            url={image?.url}
            alt={image?.altText || product.name}
            className="aspect-square"
            eager
          />
          {product.images.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {product.images.map((item, index) => (
                <button
                  key={item.id}
                  className={`shrink-0 rounded-control p-1 ${index === imageIndex ? 'ring-2 ring-brand' : ''}`}
                  aria-label={`View image ${index + 1}`}
                  aria-pressed={index === imageIndex}
                  onClick={() => setImageIndex(index)}
                >
                  <ProductImage
                    url={item.url}
                    alt={item.altText || `${product.name}, image ${index + 1}`}
                    className="size-20"
                  />
                </button>
              ))}
            </div>
          )}
        </section>
        <section className="space-y-6">
          <div className="space-y-3">
            <p className="text-sm text-muted">{product.category.name}</p>
            {publicCatalog && (
              <h1 className="font-display text-4xl leading-tight sm:text-5xl">{product.name}</h1>
            )}
            <div className="flex flex-wrap gap-2">
              <Badge tone={product.isAvailable ? 'success' : 'neutral'}>
                {product.isAvailable ? 'In stock' : 'Out of stock'}
              </Badge>
              {!publicCatalog && <Badge>{product.isVisible ? 'Visible' : 'Hidden'}</Badge>}
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-xl">
              {variant && <PriceDisplay prices={variant.prices} currency={currency} showList />}
            </div>
          </div>
          <div className="space-y-3">
            <h2 className="text-sm font-semibold">Select Size</h2>
            <div className="flex flex-wrap gap-3">
              {product.variants.map((item) => (
                <button
                  key={item.id}
                  className={`btn ${variant?.id === item.id ? 'btn-primary' : 'btn-secondary'}`}
                  aria-pressed={variant?.id === item.id}
                  onClick={() => setVariantId(item.id)}
                >
                  {item.sizeCode}
                </button>
              ))}
            </div>
            {variant ? (
              <p className="text-sm text-muted">
                {variant.stockOnHand > 0
                  ? `${variant.stockOnHand} available in this size`
                  : 'This size is out of stock'}
                {!publicCatalog && <span className="ml-3">SKU {variant.sku}</span>}
              </p>
            ) : (
              <EmptyState
                title="No sizes available"
                description="This product has no available variants."
              />
            )}
          </div>
          {product.description && (
            <p className="whitespace-pre-wrap leading-7 text-muted">{product.description}</p>
          )}
          <div className="space-y-4 border-t border-line pt-6">
            <div>
              <h2 className="text-sm font-semibold">Materials</h2>
              <p className="mt-2 text-muted">{product.materials.map((m) => m.name).join(', ')}</p>
            </div>
            {product.collections.length > 0 && (
              <div>
                <h2 className="text-sm font-semibold">Collection</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  {product.collections.map((item) => (
                    <Link
                      className="inline-flex min-h-11 items-center text-sm text-brand underline underline-offset-4"
                      to={`${publicCatalog ? '/catalog' : '/manage/products'}?collectionId=${item.id}`}
                      key={item.id}
                    >
                      {item.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {Object.keys(product.information).length > 0 && (
              <div>
                <h2 className="text-sm font-semibold">Product Information</h2>
                <dl className="mt-3 space-y-3">
                  {Object.entries(product.information).map(([key, value]) => (
                    <div
                      key={key}
                      className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-3 border-b border-line pb-3"
                    >
                      <dt className="break-words text-sm text-muted">{informationLabel(key)}</dt>
                      <dd className="break-words text-sm">
                        {typeof value === 'string' ? value : stringify(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
          {!publicCatalog && (
            <section className="space-y-3 border-t border-line pt-6">
              <Button
                variant="danger"
                disabled={!canDelete || busy}
                onClick={() => {
                  setError(null);
                  setRemoving(true);
                }}
              >
                Delete product
              </Button>
              {!canDelete && (
                <p className="text-sm text-muted">
                  Reduce every size to zero stock before deleting this product.
                </p>
              )}
            </section>
          )}
        </section>
      </div>
      <Modal
        open={removing}
        title="Delete product?"
        onClose={() => setRemoving(false)}
        dismissible={!busy}
      >
        <p className="text-muted">
          Remove {product.name} from management and the catalog? This cannot be restored from the
          application.
        </p>
        {error != null && <ErrorPanel error={error} />}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" disabled={busy} onClick={() => setRemoving(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            busy={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await deleteProduct(product.id, product.version);
                notice('Product deleted.');
                client.removeQueries({ queryKey: ['products', 'detail', false, productId] });
                void client.invalidateQueries({ queryKey: ['products'] });
                navigate('/manage/products');
              } catch (failure) {
                setError(failure);
              } finally {
                setBusy(false);
              }
            }}
          >
            Delete product
          </Button>
        </div>
      </Modal>
    </div>
  );
}
