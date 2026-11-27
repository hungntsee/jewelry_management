import type { ReactNode } from 'react';
import type { Collection } from '../../collections/types/collection';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { ActionMenu } from '../../../shared/ui/ActionMenu';
import { useProductFilters } from '../hooks/useProductFilters';
import { useProducts } from '../hooks/useProducts';
import { ProductFilters } from './ProductFilters';
import { PriceDisplay } from './PriceDisplay';
import { useCategories } from '../../categories/hooks/useCategories';
import { ProductImage } from '../../../shared/ui/ProductImage';
import { Badge } from '../../../shared/ui/Badge';
import { Button } from '../../../shared/ui/Button';
import { EmptyState, ErrorPanel, LoadingState } from '../../../shared/ui/Feedback';
import { ApiError } from '../../../shared/api/errors';

export function ProductWorkspace({
  collection,
  actions,
}: {
  collection?: Collection;
  actions?: ReactNode;
}) {
  const filters = useProductFilters(false, collection?.id);
  const products = useProducts(filters.filters, false, filters.valid);
  const categories = useCategories();
  const names = new Map(categories.data?.map((item) => [item.id, item.name]));
  const items = products.data?.pages.flatMap((p) => p.items) || [];
  const hasOptionalFilters = Boolean(
    filters.values.categoryId ||
    filters.values.materialId ||
    filters.values.visibility ||
    filters.values.minPrice ||
    filters.values.maxPrice,
  );
  const emptyCollection = !!collection && !hasOptionalFilters;
  return (
    <>
      <header className="page-header">
        <div className="flex items-center gap-5">
          {collection && (
            <ProductImage
              url={collection.imageUrl}
              alt={collection.name}
              className="size-20 shrink-0"
            />
          )}
          <div>
            {collection && (
              <Link
                to="/manage/collections"
                className="mb-2 inline-flex min-h-11 items-center text-sm text-brand"
              >
                Back to collections
              </Link>
            )}
            <h1 className="page-heading">{collection?.name || 'Products'}</h1>
            <p className="mt-2 text-muted">
              {collection
                ? 'Products in this collection.'
                : 'Manage product details, visibility and inventory.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          {actions}
          <Link
            to={
              collection
                ? `/manage/products/new?collectionId=${collection.id}`
                : '/manage/products/new'
            }
            className={`btn ${collection ? 'btn-secondary' : 'btn-primary'}`}
          >
            <Plus size={18} aria-hidden="true" />
            New product
          </Link>
        </div>
      </header>
      <section className="panel space-y-6">
        <h2 className="section-title">Product catalog</h2>
        <ProductFilters
          values={filters.values}
          publicCatalog={false}
          lockCollection={!!collection}
          onApply={filters.apply}
          onReset={filters.reset}
        />
        {!filters.valid ? (
          <ErrorPanel
            error={
              new ApiError('The URL contains invalid filters. Clear filters to continue.', 400)
            }
            onRetry={filters.reset}
          />
        ) : products.isPending ? (
          <LoadingState />
        ) : products.isError && !products.data ? (
          <ErrorPanel error={products.error} onRetry={() => void products.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            title={emptyCollection ? 'No products in this collection' : undefined}
            description={
              emptyCollection ? 'Add an existing product or create a new one.' : undefined
            }
            action={
              emptyCollection ? undefined : (
                <Button variant="secondary" onClick={filters.reset}>
                  Clear filters
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="space-y-4 md:hidden">
              {items.map((product) => (
                <article
                  key={product.id}
                  className="space-y-4 rounded-control border border-line p-4"
                >
                  <div className="flex gap-4">
                    <ProductImage
                      url={product.coverImageUrl}
                      alt={product.name}
                      className="size-20 shrink-0"
                    />
                    <div className="min-w-0">
                      <Link className="font-semibold" to={`/manage/products/${product.id}`}>
                        {product.name}
                      </Link>
                      <p className="mt-1 text-xs text-muted">{product.productCode}</p>
                      <div className="mt-2">
                        <PriceDisplay prices={product.prices} currency={filters.currency} />
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Badge tone={product.isAvailable ? 'success' : 'neutral'}>
                      {product.isAvailable ? 'In stock' : 'Out of stock'}
                    </Badge>
                    <Badge>{product.isVisible ? 'Visible' : 'Hidden'}</Badge>
                  </div>
                  <div className="flex justify-end">
                    <ActionMenu
                      label={product.name}
                      items={[
                        { label: 'Edit product', to: `/manage/products/${product.id}/edit` },
                        { label: 'Manage stock', to: `/manage/products/${product.id}/inventory` },
                      ]}
                    />
                  </div>
                </article>
              ))}
            </div>
            <div className="table-shell hidden md:block">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col">Category</th>
                    <th scope="col">Price · {filters.currency}</th>
                    <th scope="col">Availability</th>
                    <th scope="col">Visibility</th>
                    <th scope="col" className="text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((product) => (
                    <tr key={product.id}>
                      <td>
                        <div className="flex min-w-52 items-center gap-4">
                          <ProductImage
                            url={product.coverImageUrl}
                            alt={product.name}
                            className="size-16 shrink-0"
                          />
                          <div>
                            <Link
                              className="font-semibold hover:underline"
                              to={`/manage/products/${product.id}`}
                            >
                              {product.name}
                            </Link>
                            <p className="mt-1 text-xs text-muted">{product.productCode}</p>
                          </div>
                        </div>
                      </td>
                      <td>{names.get(product.categoryId) || '—'}</td>
                      <td>
                        <PriceDisplay prices={product.prices} currency={filters.currency} />
                      </td>
                      <td>
                        <Badge tone={product.isAvailable ? 'success' : 'neutral'}>
                          {product.isAvailable ? 'In stock' : 'Out of stock'}
                        </Badge>
                      </td>
                      <td>
                        <Badge>{product.isVisible ? 'Visible' : 'Hidden'}</Badge>
                      </td>
                      <td>
                        <div className="flex justify-end">
                          <ActionMenu
                            label={product.name}
                            items={[
                              { label: 'Edit product', to: `/manage/products/${product.id}/edit` },
                              {
                                label: 'Manage stock',
                                to: `/manage/products/${product.id}/inventory`,
                              },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="space-y-4 text-center">
              {products.isError && (
                <ErrorPanel error={products.error} onRetry={() => void products.refetch()} />
              )}
              {products.hasNextPage && (
                <Button
                  variant="secondary"
                  busy={products.isFetchingNextPage}
                  onClick={() => void products.fetchNextPage()}
                >
                  Load more products
                </Button>
              )}
            </div>
          </>
        )}
      </section>
    </>
  );
}
