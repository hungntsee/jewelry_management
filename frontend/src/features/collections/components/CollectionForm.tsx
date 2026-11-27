import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { collectionInputSchema } from '../schemas/collectionSchemas';
import { isUncertain } from '../../../shared/api/errors';
import { Button } from '../../../shared/ui/Button';
import { Field } from '../../../shared/ui/Field';
import { ProductImage } from '../../../shared/ui/ProductImage';
import { ErrorPanel } from '../../../shared/ui/Feedback';

export function CollectionForm({
  onSubmit,
  onCancel,
  onVerify,
  onPendingChange,
}: {
  onSubmit: (name: string, imageUrl: string) => Promise<void>;
  onCancel: () => void;
  onVerify: () => Promise<void>;
  onPendingChange: (pending: boolean) => void;
}) {
  const form = useForm<{ name: string; imageUrl: string }>({
    resolver: zodResolver(collectionInputSchema),
    defaultValues: { name: '', imageUrl: '' },
  });
  const [error, setError] = useState<unknown>(null);
  const [preview, setPreview] = useState('');
  const uncertain = error != null && isUncertain(error);
  return (
    <form
      className="space-y-5"
      noValidate
      onSubmit={form.handleSubmit(async ({ name, imageUrl }) => {
        setError(null);
        onPendingChange(true);
        try {
          await onSubmit(name, imageUrl);
        } catch (failure) {
          setError(failure);
        } finally {
          onPendingChange(false);
        }
      })}
    >
      <Field name="collection-name" label="Name" error={form.formState.errors.name?.message}>
        <input
          id="collection-name"
          className="field-control"
          autoFocus
          maxLength={100}
          aria-invalid={!!form.formState.errors.name}
          {...form.register('name')}
        />
      </Field>
      <Field
        name="collection-image"
        label="Cover image URL"
        error={form.formState.errors.imageUrl?.message}
      >
        <input
          id="collection-image"
          className="field-control"
          type="url"
          maxLength={2048}
          aria-invalid={!!form.formState.errors.imageUrl}
          {...form.register('imageUrl', { onChange: () => setPreview('') })}
        />
      </Field>
      <p className="text-sm text-muted">Optional. Use an HTTP or HTTPS image URL.</p>
      {preview && (
        <ProductImage
          url={preview}
          alt={form.getValues('name') || 'Collection cover preview'}
          className="aspect-[16/9]"
        />
      )}
      <Button
        variant="secondary"
        onClick={async () => {
          if (await form.trigger('imageUrl')) setPreview(form.getValues('imageUrl').trim());
        }}
      >
        Preview image
      </Button>
      {error != null && <ErrorPanel error={error} />}
      {uncertain && (
        <div className="space-y-3 text-sm">
          <p>The collection may already exist. Check the list before creating it again.</p>
          <Button variant="secondary" onClick={() => void onVerify()}>
            Check list
          </Button>
        </div>
      )}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" disabled={form.formState.isSubmitting} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" busy={form.formState.isSubmitting} disabled={uncertain}>
          Save
        </Button>
      </div>
    </form>
  );
}
