import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { nameInputSchema } from '../schemas/contracts';
import { isConflict, isUncertain } from '../api/errors';
import { Button } from './Button';
import { Field } from './Field';
import { ErrorPanel } from './Feedback';
import { Modal } from './Modal';

export function NameEditor({
  initialName = '',
  creating = false,
  onSubmit,
  onCancel,
  onReload,
  onVerify,
  onPendingChange,
}: {
  initialName?: string;
  creating?: boolean;
  onSubmit: (name: string) => Promise<void>;
  onCancel: () => void;
  onReload?: () => Promise<void>;
  onVerify?: () => Promise<void>;
  onPendingChange?: (pending: boolean) => void;
}) {
  const form = useForm<{ name: string }>({
    resolver: zodResolver(nameInputSchema),
    defaultValues: { name: initialName },
  });
  const [error, setError] = useState<unknown>(null);
  const [review, setReview] = useState(false);
  const uncertain = creating && error != null && isUncertain(error);
  return (
    <form
      className="space-y-5"
      onSubmit={form.handleSubmit(async ({ name }) => {
        setError(null);
        onPendingChange?.(true);
        try {
          await onSubmit(name);
        } catch (failure) {
          setError(failure);
        } finally {
          onPendingChange?.(false);
        }
      })}
    >
      <Field name="reference-name" label="Name" error={form.formState.errors.name?.message}>
        <input
          id="reference-name"
          className="field-control"
          autoFocus
          maxLength={100}
          aria-invalid={!!form.formState.errors.name}
          aria-describedby={form.formState.errors.name ? 'reference-name-error' : undefined}
          {...form.register('name')}
        />
      </Field>
      {error != null && <ErrorPanel error={error} />}
      {uncertain && (
        <div className="space-y-3 text-sm">
          <p>The item may already have been created. Check the list before submitting again.</p>
          <Button variant="secondary" onClick={() => void onVerify?.()}>
            Check list
          </Button>
        </div>
      )}
      {isConflict(error) && onReload && (
        <Button variant="secondary" onClick={() => setReview(true)}>
          Review saved value
        </Button>
      )}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" disabled={form.formState.isSubmitting} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          type="submit"
          busy={form.formState.isSubmitting}
          disabled={uncertain || isConflict(error)}
        >
          Save
        </Button>
      </div>
      <Modal open={review} title="Replace your draft?" onClose={() => setReview(false)}>
        <p className="text-muted">
          Load the latest saved value. Your current name edit will be replaced.
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={() => setReview(false)}>
            Keep editing
          </Button>
          <Button
            onClick={async () => {
              try {
                await onReload?.();
              } catch (failure) {
                setError(failure);
              }
              setReview(false);
            }}
          >
            Load saved value
          </Button>
        </div>
      </Modal>
    </form>
  );
}
