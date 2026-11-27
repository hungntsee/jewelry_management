import { useState } from 'react';
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { Plus, X } from 'lucide-react';
import { Button } from '../../../shared/ui/Button';
import { Field } from '../../../shared/ui/Field';
import { newVariant } from '../utils/formValues';
import type { ProductFormValues } from '../types/product';

function VariantRow({
  index,
  onRemove,
  last,
}: {
  index: number;
  onRemove: () => void;
  last: boolean;
}) {
  const {
    control,
    register,
    setValue,
    formState: { errors },
  } = useFormContext<ProductFormValues>();
  const row = useWatch({ control, name: `variants.${index}` });
  const error = errors.variants?.[index];
  const [listOpen, setListOpen] = useState(!!row.listUsd);
  const prefix = `variants.${index}` as const;
  const canRemove = !last && (!row.id || row.stockOnHand === 0);
  return (
    <section
      className="space-y-4 rounded-control border border-line p-4"
      aria-label={`Size ${index + 1}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">Size {index + 1}</h3>
        <Button
          variant="quiet"
          disabled={!canRemove}
          title={
            !canRemove ? 'Keep at least one size. Stocked sizes cannot be removed.' : undefined
          }
          aria-label={`Remove size ${index + 1}`}
          onClick={onRemove}
        >
          <X size={18} aria-hidden="true" />
          Remove
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Field name={`${prefix}.sizeCode`} label="Size" error={error?.sizeCode?.message}>
          <input
            className="field-control"
            id={`${prefix}.sizeCode`}
            maxLength={32}
            aria-invalid={!!error?.sizeCode}
            {...register(`${prefix}.sizeCode`)}
          />
        </Field>
        <Field name={`${prefix}.sku`} label="SKU" error={error?.sku?.message}>
          <input
            className="field-control"
            id={`${prefix}.sku`}
            maxLength={64}
            aria-invalid={!!error?.sku}
            {...register(`${prefix}.sku`)}
          />
        </Field>
        <Field
          name={`${prefix}.sellingUsd`}
          label="Selling price · USD"
          error={error?.sellingUsd?.message}
        >
          <input
            className="field-control tabular-nums"
            id={`${prefix}.sellingUsd`}
            inputMode="decimal"
            aria-invalid={!!error?.sellingUsd}
            {...register(`${prefix}.sellingUsd`)}
          />
        </Field>
        {!row.id ? (
          <Field
            name={`${prefix}.initialQuantity`}
            label="Initial quantity"
            error={error?.initialQuantity?.message}
          >
            <input
              className="field-control"
              id={`${prefix}.initialQuantity`}
              inputMode="numeric"
              aria-invalid={!!error?.initialQuantity}
              {...register(`${prefix}.initialQuantity`)}
            />
          </Field>
        ) : (
          <div>
            <span className="field-label">Stock on hand</span>
            <p className="mt-3 tabular-nums">{row.stockOnHand}</p>
            <p className="mt-2 text-xs text-muted">Change stock from the inventory screen.</p>
          </div>
        )}
      </div>
      {listOpen ? (
        <div className="space-y-4 border-t border-line pt-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              name={`${prefix}.listUsd`}
              label="List price · USD"
              error={error?.listUsd?.message}
            >
              <input
                className="field-control"
                id={`${prefix}.listUsd`}
                inputMode="decimal"
                aria-invalid={!!error?.listUsd}
                {...register(`${prefix}.listUsd`)}
              />
            </Field>
          </div>
          <Button
            variant="quiet"
            onClick={() => {
              setValue(`${prefix}.listUsd`, '', { shouldDirty: true });
              setListOpen(false);
            }}
          >
            Remove list price
          </Button>
        </div>
      ) : (
        <Button variant="secondary" onClick={() => setListOpen(true)}>
          Add list price
        </Button>
      )}
    </section>
  );
}
export function VariantEditor() {
  const {
    control,
    formState: { errors },
  } = useFormContext<ProductFormValues>();
  const { fields, append, remove } = useFieldArray({
    control,
    name: 'variants',
    keyName: 'formKey',
  });
  return (
    <section className="panel space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="section-title">Sizes and prices</h2>
        <Button
          variant="secondary"
          disabled={fields.length >= 50}
          onClick={() => append(newVariant())}
        >
          <Plus size={18} aria-hidden="true" />
          Add size
        </Button>
      </div>
      <p className="text-sm text-muted">
        All prices are in USD. Use ONE_SIZE for a product without sizes.
      </p>
      {errors.variants?.message && (
        <p className="field-error" role="alert">
          {errors.variants.message}
        </p>
      )}
      {fields.map((field, index) => (
        <VariantRow
          key={field.formKey}
          index={index}
          last={fields.length === 1}
          onRemove={() => remove(index)}
        />
      ))}
    </section>
  );
}
