import { useEffect, useRef, useState } from 'react';
import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useCategories } from '../../categories/hooks/useCategories';
import { useMaterials } from '../../materials/hooks/useMaterials';
import { useCollections } from '../../collections/hooks/useCollections';
import { filterSchema } from '../hooks/useProductFilters';
import type { FilterValues } from '../hooks/useProductFilters';
import { Button } from '../../../shared/ui/Button';
import { Field } from '../../../shared/ui/Field';
import { PriceRangeSlider } from './PriceRangeSlider';

export function ProductFilters({
  values,
  publicCatalog,
  onApply,
  onReset,
  lockCollection = false,
}: {
  values: FilterValues;
  publicCatalog: boolean;
  lockCollection?: boolean;
  onApply: (value: FilterValues) => void;
  onReset: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const categories = useCategories();
  const materials = useMaterials();
  const collections = useCollections();
  const form = useForm<FilterValues>({
    resolver: zodResolver(filterSchema),
    defaultValues: values,
  });
  const priceRange = useRef<HTMLDetailsElement>(null);
  const [currency, minimum, maximum] = form.watch(['currency', 'minPrice', 'maxPrice']);
  useEffect(() => form.reset(values), [values, form]);
  return (
    <div className="space-y-4">
      <Button
        className="sm:hidden"
        variant="secondary"
        aria-expanded={expanded}
        aria-controls="product-filter-fields"
        onClick={() => setExpanded(!expanded)}
      >
        {expanded ? 'Hide filters' : 'Filter products'}
      </Button>
      <form
        id="product-filter-fields"
        className={`space-y-4 ${expanded ? 'block' : 'hidden'} sm:block`}
        aria-label="Product filters"
        onSubmit={form.handleSubmit(onApply, (errors) => {
          if ((errors.minPrice || errors.maxPrice) && priceRange.current)
            priceRange.current.open = true;
        })}
      >
        <div className="grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
          <Field name="filter-category" label="Category">
            <select
              id="filter-category"
              className="field-control"
              disabled={categories.isPending || categories.isError}
              {...form.register('categoryId')}
            >
              <option value="">All categories</option>
              {categories.data?.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {!item.isActive ? ' (inactive)' : ''}
                </option>
              ))}
            </select>
          </Field>
          <Field name="filter-material" label="Material">
            <select
              id="filter-material"
              className="field-control"
              disabled={materials.isPending || materials.isError}
              {...form.register('materialId')}
            >
              <option value="">All materials</option>
              {materials.data?.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                  {!item.isActive ? ' (inactive)' : ''}
                </option>
              ))}
            </select>
          </Field>
          <Field name="filter-collection" label="Collection">
            <select
              id="filter-collection"
              className="field-control"
              disabled={lockCollection || collections.isPending || collections.isError}
              {...form.register('collectionId')}
            >
              <option value="">All collections</option>
              {collections.data?.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </Field>

          {!publicCatalog && (
            <Field name="filter-visibility" label="Visibility">
              <select
                id="filter-visibility"
                className="field-control"
                {...form.register('visibility')}
              >
                <option value="">All visibility</option>
                <option value="true">Visible</option>
                <option value="false">Hidden</option>
              </select>
            </Field>
          )}

          <div className="flex flex-wrap gap-2">
            <Button type="submit">Apply filters</Button>
            <Button
              variant="quiet"
              onClick={() => {
                form.reset({
                  ...values,
                  categoryId: '',
                  materialId: '',
                  collectionId: lockCollection ? values.collectionId : '',
                  minPrice: '',
                  maxPrice: '',
                  visibility: '',
                });
                onReset();
              }}
            >
              Clear filters
            </Button>
          </div>
        </div>
        <details ref={priceRange} className="price-filter">
          <summary className="price-filter-trigger">
            <span className="flex items-center gap-2">
              <SlidersHorizontal size={16} aria-hidden="true" />
              <span>Price range (optional)</span>
              {(values.minPrice || values.maxPrice) && (
                <span className="rounded-full bg-brand/10 px-2 py-1 text-xs text-brand">
                  Applied
                </span>
              )}
            </span>
            <ChevronDown className="price-filter-chevron" size={18} aria-hidden="true" />
          </summary>
          <div className={`grid gap-4 px-4 pt-4 sm:grid-cols-2`}>
            <Field
              name="minPrice"
              label="Minimum price (USD)"
              error={form.formState.errors.minPrice?.message}
            >
              <input
                id="minPrice"
                className="field-control"
                inputMode="decimal"
                aria-invalid={!!form.formState.errors.minPrice}
                {...form.register('minPrice')}
              />
            </Field>
            <Field
              name="maxPrice"
              label="Maximum price (USD)"
              error={form.formState.errors.maxPrice?.message}
            >
              <input
                id="maxPrice"
                className="field-control"
                inputMode="decimal"
                aria-invalid={!!form.formState.errors.maxPrice}
                {...form.register('maxPrice')}
              />
            </Field>
          </div>
          <div className="mt-5 max-w-3xl px-4 pb-4">
            <PriceRangeSlider
              currency={currency}
              minimum={minimum}
              maximum={maximum}
              onChange={(field, value) =>
                form.setValue(field, value, { shouldDirty: true, shouldValidate: true })
              }
            />
          </div>
        </details>
        {(categories.isError || materials.isError || collections.isError) && (
          <p className="text-sm text-danger" role="alert">
            Some filter options could not load.{' '}
            <button
              type="button"
              className="min-h-11 underline"
              onClick={() => {
                void categories.refetch();
                void materials.refetch();
                void collections.refetch();
              }}
            >
              Reload options
            </button>
          </p>
        )}
      </form>
    </div>
  );
}
