import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { stringify } from 'lossless-json';
import { useQueryClient } from '@tanstack/react-query';
import { useCategories } from '../../categories/hooks/useCategories';
import { useMaterials } from '../../materials/hooks/useMaterials';
import { useCollections } from '../../collections/hooks/useCollections';
import { createCollection } from '../../collections/api/collectionApi';
import { getProduct, saveProduct } from '../api/productApi';
import { parseInformation, productFormSchema } from '../schemas/productSchemas';
import { formValues } from '../utils/formValues';
import type { ProductDetail, ProductFormValues } from '../types/product';
import { useUnsavedChanges } from '../../../shared/hooks/useUnsavedChanges';
import { isConflict, isUncertain } from '../../../shared/api/errors';
import { Badge } from '../../../shared/ui/Badge';
import { Button } from '../../../shared/ui/Button';
import { Field } from '../../../shared/ui/Field';
import { ErrorPanel, LoadingState } from '../../../shared/ui/Feedback';
import { Modal } from '../../../shared/ui/Modal';
import { CollectionForm } from '../../collections/components/CollectionForm';
import { useNotice } from '../../../shared/ui/NoticeProvider';
import { VariantEditor } from './VariantEditor';
import { ImageUrlEditor } from './ImageUrlEditor';

export function ProductForm({
  product,
  initialCollectionId,
}: {
  product?: ProductDetail;
  initialCollectionId?: string;
}) {
  const [baseline, setBaseline] = useState(product);
  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: {
      ...formValues(product),
      ...(!product && initialCollectionId ? { collectionIds: [initialCollectionId] } : {}),
    },
    shouldFocusError: true,
  });
  const categories = useCategories();
  const materials = useMaterials();
  const collections = useCollections();
  const [error, setError] = useState<unknown>(null);
  const [review, setReview] = useState<ProductDetail | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);
  const [newCollection, setNewCollection] = useState(false);
  const [collectionBusy, setCollectionBusy] = useState(false);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const notice = useNotice();
  const guard = useUnsavedChanges(form.formState.isDirty);
  const lookupsBusy = categories.isPending || materials.isPending || collections.isPending;
  const lookupError = categories.error || materials.error || collections.error;
  const busy = form.formState.isSubmitting;
  const uncertain = error != null && isUncertain(error);
  const retainedMaterials = new Set(baseline?.materials.map((m) => m.id));
  async function reviewLatest() {
    if (!baseline) return;
    setReviewBusy(true);
    try {
      setReview(await getProduct(baseline.id));
    } catch (failure) {
      setError(failure);
    } finally {
      setReviewBusy(false);
    }
  }
  async function submit(values: ProductFormValues) {
    setError(null);
    try {
      const saved = await saveProduct(values, baseline);
      form.reset(formValues(saved));
      guard.allowNavigation();
      queryClient.setQueryData(['products', 'detail', false, saved.id], saved);
      void queryClient.invalidateQueries({ queryKey: ['products', 'list'] });
      notice('Product saved.');
      navigate(`/manage/products/${saved.id}`);
    } catch (failure) {
      setError(failure);
    }
  }
  return (
    <FormProvider {...form}>
      <form
        onSubmit={form.handleSubmit(submit, () =>
          document.getElementById('product-form-errors')?.focus(),
        )}
        noValidate
      >
        <header className="page-header">
          <div>
            <h1 className="page-heading">{baseline ? 'Edit product' : 'New product'}</h1>
            <p className="mt-2 text-muted">
              {baseline
                ? `${baseline.name} · ${baseline.productCode}`
                : 'Add the details, sizes and prices for a new product.'}
            </p>
          </div>
          <div className="flex gap-3">
            <Button
              variant="secondary"
              disabled={busy}
              onClick={() =>
                navigate(
                  baseline
                    ? `/manage/products/${baseline.id}`
                    : initialCollectionId
                      ? `/manage/collections/${initialCollectionId}`
                      : '/manage/products',
                )
              }
            >
              Cancel
            </Button>
            <Button
              type="submit"
              busy={busy}
              disabled={lookupsBusy || !!lookupError || uncertain || isConflict(error)}
            >
              Save changes
            </Button>
          </div>
        </header>
        {Object.keys(form.formState.errors).length > 0 && (
          <div id="product-form-errors" className="error-panel mb-6" role="alert" tabIndex={-1}>
            Some fields need attention. Review the highlighted fields below.
          </div>
        )}
        {error != null && (
          <div className="mb-6 space-y-4">
            <ErrorPanel error={error} />
            {uncertain && (
              <p className="text-sm">
                The save was not confirmed.{' '}
                {baseline
                  ? 'Review the latest product before trying again.'
                  : 'This product may already exist. Check its product code in the list before creating it again.'}
              </p>
            )}
            {baseline && (isConflict(error) || uncertain) && (
              <Button variant="secondary" busy={reviewBusy} onClick={() => void reviewLatest()}>
                Review latest product
              </Button>
            )}
            {!baseline && uncertain && (
              <Link
                className="btn btn-secondary"
                target="_blank"
                rel="noreferrer"
                to="/manage/products"
              >
                Check product list in a new tab
              </Link>
            )}
          </div>
        )}
        {lookupError ? (
          <div className="mb-6">
            <ErrorPanel
              error={lookupError}
              onRetry={() => {
                void categories.refetch();
                void materials.refetch();
                void collections.refetch();
              }}
            />
          </div>
        ) : null}
        {lookupsBusy ? (
          <LoadingState label="Loading product options" />
        ) : (
          <fieldset
            disabled={busy}
            className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(300px,1fr)]"
          >
            <div className="min-w-0 space-y-6">
              <section className="panel space-y-5">
                <h2 className="section-title">Product details</h2>
                <div className="grid gap-5 md:grid-cols-[2fr_1fr]">
                  <Field
                    name="name"
                    label="Product name"
                    error={form.formState.errors.name?.message}
                  >
                    <input
                      id="name"
                      className="field-control"
                      maxLength={200}
                      aria-invalid={!!form.formState.errors.name}
                      {...form.register('name')}
                    />
                  </Field>
                  <Field
                    name="productCode"
                    label="Product code"
                    error={form.formState.errors.productCode?.message}
                  >
                    <input
                      id="productCode"
                      className="field-control"
                      maxLength={64}
                      aria-invalid={!!form.formState.errors.productCode}
                      {...form.register('productCode')}
                    />
                  </Field>
                </div>
                <Field
                  name="categoryId"
                  label="Category"
                  error={form.formState.errors.categoryId?.message}
                >
                  <select
                    id="categoryId"
                    className="field-control"
                    aria-invalid={!!form.formState.errors.categoryId}
                    {...form.register('categoryId')}
                  >
                    <option value="">Select a category</option>
                    {categories.data
                      ?.filter((item) => item.isActive || item.id === baseline?.category.id)
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                          {!item.isActive ? ' (inactive, retained)' : ''}
                        </option>
                      ))}
                  </select>
                </Field>
                <fieldset className="space-y-3">
                  <legend className="field-label mb-3">Materials</legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {materials.data
                      ?.filter((item) => item.isActive || retainedMaterials.has(item.id))
                      .map((item) => (
                        <label
                          key={item.id}
                          className="flex min-h-11 items-center gap-3 rounded-control border border-line px-3 text-sm"
                        >
                          <input
                            className="size-4 shrink-0 accent-brand"
                            type="checkbox"
                            value={item.id}
                            {...form.register('materialIds')}
                          />
                          {item.name}
                          {!item.isActive && <span className="text-xs text-muted">Inactive</span>}
                        </label>
                      ))}
                  </div>
                  {form.formState.errors.materialIds?.message && (
                    <p role="alert" className="field-error">
                      {form.formState.errors.materialIds.message}
                    </p>
                  )}
                </fieldset>
                <fieldset className="space-y-3">
                  <legend className="field-label mb-3">Collection</legend>
                  <Button variant="quiet" onClick={() => setNewCollection(true)}>
                    New collection
                  </Button>
                  <select
                    className="field-control"
                    aria-label="Collection"
                    value={form.watch('collectionIds')[0] || ''}
                    onChange={(event) =>
                      form.setValue(
                        'collectionIds',
                        event.target.value ? [event.target.value] : [],
                        { shouldDirty: true, shouldValidate: true },
                      )
                    }
                  >
                    <option value="">No collection</option>
                    {collections.data?.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                  {form.formState.errors.collectionIds?.message && (
                    <p role="alert" className="field-error">
                      {form.formState.errors.collectionIds.message}
                    </p>
                  )}
                </fieldset>
                <Field
                  name="description"
                  label="Description"
                  error={form.formState.errors.description?.message}
                >
                  <textarea
                    id="description"
                    className="field-control min-h-28"
                    maxLength={4000}
                    {...form.register('description')}
                  />
                </Field>
              </section>
              <VariantEditor />
              <section className="panel space-y-5">
                <div>
                  <h2 className="section-title">Product information</h2>
                  <p className="mt-2 text-sm text-muted">
                    Add descriptive attributes such as weight, finish or care. Existing keys and
                    values are preserved.
                  </p>
                </div>
                <Field
                  name="information"
                  label="Additional information (JSON object)"
                  error={form.formState.errors.information?.message}
                >
                  <textarea
                    id="information"
                    className="field-control min-h-44 font-mono"
                    spellCheck={false}
                    aria-invalid={!!form.formState.errors.information}
                    {...form.register('information')}
                  />
                </Field>
                <Button
                  variant="secondary"
                  onClick={() => {
                    try {
                      const value = parseInformation(form.getValues('information'));
                      form.setValue('information', stringify(value, null, 2) || '{}', {
                        shouldDirty: true,
                        shouldValidate: true,
                      });
                    } catch {
                      void form.trigger('information');
                    }
                  }}
                >
                  Format information
                </Button>
              </section>
            </div>
            <div className="min-w-0 space-y-6">
              <ImageUrlEditor />
              <section className="panel space-y-3">
                <h2 className="section-title">Visibility</h2>
                <Badge tone={baseline?.isVisible ? 'success' : 'neutral'}>
                  {baseline?.isVisible ? 'Visible' : 'Hidden'}
                </Badge>
                <p className="text-sm text-muted">
                  {baseline
                    ? 'Change visibility from the product details screen after saving.'
                    : 'New products are hidden until you show them from product details.'}
                </p>
              </section>
            </div>
          </fieldset>
        )}
        <Modal open={review !== null} title="Review latest product" onClose={() => setReview(null)}>
          {review && (
            <>
              <p className="font-semibold">{review.name}</p>
              <p className="text-sm text-muted">
                Saved {new Date(review.updatedAt).toLocaleString()}. Loading it will replace your
                current draft, including prices and sizes.
              </p>
              <div className="flex flex-wrap justify-end gap-3">
                <Button variant="secondary" onClick={() => setReview(null)}>
                  Keep editing
                </Button>
                <Button
                  onClick={() => {
                    setBaseline(review);
                    form.reset(formValues(review));
                    setReview(null);
                    setError(null);
                  }}
                >
                  Load latest product
                </Button>
              </div>
            </>
          )}
        </Modal>
        <Modal
          open={newCollection}
          title="New collection"
          dismissible={!collectionBusy}
          onClose={() => setNewCollection(false)}
        >
          <CollectionForm
            onPendingChange={setCollectionBusy}
            onCancel={() => setNewCollection(false)}
            onVerify={async () => {
              await collections.refetch();
              setNewCollection(false);
            }}
            onSubmit={async (name, imageUrl) => {
              const item = await createCollection(name, imageUrl);
              await queryClient.invalidateQueries({ queryKey: ['collections'] });
              form.setValue('collectionIds', [item.id], { shouldDirty: true });
              notice('Collection created.');
              setNewCollection(false);
            }}
          />
        </Modal>
        {guard.dialog}
      </form>
    </FormProvider>
  );
}
