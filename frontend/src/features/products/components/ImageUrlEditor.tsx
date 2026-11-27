import { useState } from 'react';
import { useFieldArray, useFormContext } from 'react-hook-form';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { Button } from '../../../shared/ui/Button';
import { Field } from '../../../shared/ui/Field';
import { ProductImage } from '../../../shared/ui/ProductImage';
import { Badge } from '../../../shared/ui/Badge';
import type { ProductFormValues } from '../types/product';

function ImageRow({
  index,
  count,
  move,
  remove,
}: {
  index: number;
  count: number;
  move: (from: number, to: number) => void;
  remove: (index: number) => void;
}) {
  const {
    register,
    getValues,
    formState: { errors },
  } = useFormContext<ProductFormValues>();
  const [preview, setPreview] = useState(getValues(`images.${index}.url`));
  const error = errors.images?.[index];
  const prefix = `images.${index}` as const;
  return (
    <div className="space-y-4 border-b border-line pb-5 last:border-b-0 last:pb-0">
      <div className="relative">
        <ProductImage
          url={preview}
          alt={getValues(`${prefix}.altText`) || 'Product image preview'}
          className="aspect-[4/3]"
        />
        {index === 0 && (
          <span className="absolute left-3 top-3">
            <Badge>Cover</Badge>
          </span>
        )}
      </div>
      <Field name={`${prefix}.url`} label="Image URL" error={error?.url?.message}>
        <input
          className="field-control"
          id={`${prefix}.url`}
          type="url"
          maxLength={2048}
          aria-invalid={!!error?.url}
          {...register(`${prefix}.url`, { onChange: () => setPreview('') })}
        />
      </Field>
      <Field name={`${prefix}.altText`} label="Alt text" error={error?.altText?.message}>
        <input
          className="field-control"
          id={`${prefix}.altText`}
          maxLength={200}
          {...register(`${prefix}.altText`)}
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => setPreview(getValues(`${prefix}.url`))}>
          Preview
        </Button>
        <Button
          variant="quiet"
          aria-label={`Move image ${index + 1} up`}
          disabled={index === 0}
          onClick={() => move(index, index - 1)}
        >
          <ArrowUp size={18} />
        </Button>
        <Button
          variant="quiet"
          aria-label={`Move image ${index + 1} down`}
          disabled={index === count - 1}
          onClick={() => move(index, index + 1)}
        >
          <ArrowDown size={18} />
        </Button>
        <Button
          variant="quiet"
          aria-label={`Remove image ${index + 1}`}
          onClick={() => remove(index)}
        >
          <X size={18} />
        </Button>
      </div>
    </div>
  );
}
export function ImageUrlEditor() {
  const {
    control,
    formState: { errors },
  } = useFormContext<ProductFormValues>();
  const { fields, append, move, remove } = useFieldArray({
    control,
    name: 'images',
    keyName: 'formKey',
  });
  return (
    <section className="panel space-y-5">
      <h2 className="section-title">Product images</h2>
      <p className="text-sm text-muted">
        Use HTTP or HTTPS image URLs. The first image is the cover. File uploads are not available.
      </p>
      {errors.images?.message && (
        <p role="alert" className="field-error">
          {errors.images.message}
        </p>
      )}
      {fields.map((image, index) => (
        <ImageRow
          key={image.formKey}
          index={index}
          count={fields.length}
          move={move}
          remove={remove}
        />
      ))}
      <Button
        variant="secondary"
        disabled={fields.length >= 10}
        onClick={() => append({ url: '', altText: '' })}
      >
        <Plus size={18} aria-hidden="true" />
        Add image
      </Button>
      <p className="text-xs text-muted">Up to 10 images. Preview a URL before saving.</p>
    </section>
  );
}
