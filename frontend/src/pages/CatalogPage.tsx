import { useProductFilters } from '../features/products/hooks/useProductFilters';
import { useProducts } from '../features/products/hooks/useProducts';
import { ProductFilters } from '../features/products/components/ProductFilters';
import { ProductCard } from '../features/products/components/ProductCard';
import { useCategories } from '../features/categories/hooks/useCategories';
import { EmptyState, ErrorPanel } from '../shared/ui/Feedback';
import { ApiError } from '../shared/api/errors';
import { Button } from '../shared/ui/Button';

export function Component() {
  const filters = useProductFilters(true);
  const products = useProducts(filters.filters, true, filters.valid);
  const categories = useCategories();
  const names = new Map(categories.data?.map((item) => [item.id, item.name]));
  const items = products.data?.pages.flatMap((p) => p.items) || [];
  return (
    <div className="mx-auto max-w-[1440px] px-5 pb-16 pt-10 sm:px-8 lg:px-16">
      <header className="mb-10">
        <h1 className="max-w-4xl font-display text-4xl leading-tight sm:text-5xl lg:text-[3.5rem]">
          Jewelry for every day.
        </h1>
        <p className="mt-5 max-w-2xl text-base text-muted sm:text-lg">
          Explore silver, gold and pearl pieces. Find the one that feels like you.
        </p>
      </header>
      <ProductFilters
        values={filters.values}
        publicCatalog
        onApply={filters.apply}
        onReset={filters.reset}
      />
      <div className="mb-6 mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-2xl">Explore the collection</h2>
        <p className="text-sm text-muted">Prices shown in {filters.currency}</p>
      </div>
      {!filters.valid ? (
        <ErrorPanel
          error={new ApiError('The URL contains invalid filters. Clear filters to continue.', 400)}
          onRetry={filters.reset}
        />
      ) : products.isPending ? (
        <div role="status" className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          <span className="sr-only">Loading products</span>
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} aria-hidden="true" className="space-y-5 motion-safe:animate-pulse">
              <div className="aspect-[6/5] rounded-card bg-line/60" />
              <div className="h-7 w-3/4 rounded bg-line/60" />
              <div className="h-5 w-1/4 rounded bg-line/60" />
              <div className="h-6 w-1/2 rounded bg-line/60" />
              <div className="h-11 w-1/3 rounded bg-line/60" />
            </div>
          ))}
        </div>
      ) : products.isError && !products.data ? (
        <ErrorPanel error={products.error} onRetry={() => void products.refetch()} />
      ) : items.length === 0 ? (
        <EmptyState
          action={
            <Button variant="secondary" onClick={filters.reset}>
              Clear filters
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((product, index) => (
              <ProductCard
                key={product.id}
                product={product}
                eager={index === 0}
                currency={filters.currency}
                category={names.get(product.categoryId)}
              />
            ))}
          </div>
          <div className="mt-12 space-y-5 text-center">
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
    </div>
  );
}
