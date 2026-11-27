import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { stockFormSchema } from '../schemas/stockSchemas';
import type { StockFormValues } from '../types/stock';
import type { ProductDetail } from '../../products/types/product';
import { Button } from '../../../shared/ui/Button';
import { Field } from '../../../shared/ui/Field';
import { ErrorPanel } from '../../../shared/ui/Feedback';
import { useUnsavedChanges } from '../../../shared/hooks/useUnsavedChanges';

export function StockAdjustmentForm({
  product,
  disabled,
  pending,
  onSubmit,
}: {
  product: ProductDetail;
  disabled: boolean;
  pending: boolean;
  onSubmit: (values: StockFormValues) => Promise<void>;
}) {
  const form = useForm<StockFormValues>({
    resolver: zodResolver(stockFormSchema),
    defaultValues: {
      variantId: product.variants[0]?.id || '',
      direction: 'add',
      quantity: '1',
      reason: '',
    },
  });
  const [error, setError] = useState<unknown>(null);
  const selected = product.variants.find((v) => v.id === form.watch('variantId'));
  const guard = useUnsavedChanges(form.formState.isDirty && !pending);
  return (
    <>
      <form
        className="panel space-y-5"
        onSubmit={form.handleSubmit(async (values) => {
          setError(null);
          try {
            await onSubmit(values);
            form.reset({ ...values, quantity: '1', reason: '' });
          } catch (failure) {
            setError(failure);
          }
        })}
      >
        <h2 className="section-title">Adjust stock</h2>
        <p className="text-sm text-muted">Choose a size and record the reason for the change.</p>
        {error != null && <ErrorPanel error={error} />}
        <fieldset
          disabled={disabled || pending || form.formState.isSubmitting}
          className="min-w-0 space-y-5"
        >
          <Field name="stock-variant" label="Size" error={form.formState.errors.variantId?.message}>
            <select id="stock-variant" className="field-control" {...form.register('variantId')}>
              <option value="">Select a size</option>
              {product.variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.sizeCode} · {v.sku}
                </option>
              ))}
            </select>
          </Field>
          {selected && (
            <p className="text-sm text-muted">
              Current stock:{' '}
              <span className="font-semibold tabular-nums text-ink">{selected.stockOnHand}</span>
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="stock-direction" label="Adjustment">
              <select
                id="stock-direction"
                className="field-control"
                {...form.register('direction')}
              >
                <option value="add">Add stock</option>
                <option value="remove">Remove stock</option>
              </select>
            </Field>
            <Field
              name="stock-quantity"
              label="Quantity"
              error={form.formState.errors.quantity?.message}
            >
              <input
                id="stock-quantity"
                className="field-control"
                inputMode="numeric"
                aria-invalid={!!form.formState.errors.quantity}
                {...form.register('quantity')}
              />
            </Field>
          </div>
          <Field name="stock-reason" label="Reason" error={form.formState.errors.reason?.message}>
            <textarea
              id="stock-reason"
              className="field-control min-h-24"
              maxLength={250}
              aria-invalid={!!form.formState.errors.reason}
              {...form.register('reason')}
            />
          </Field>
          <Button type="submit" busy={form.formState.isSubmitting}>
            Save adjustment
          </Button>
        </fieldset>
      </form>
      {guard.dialog}
    </>
  );
}
