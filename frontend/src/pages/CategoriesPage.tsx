import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useCategories } from '../features/categories/hooks/useCategories';
import {
  createCategory,
  deleteCategory,
  getCategory,
  setCategoryStatus,
  updateCategory,
} from '../features/categories/api/categoryApi';
import type { Category } from '../features/categories/types/category';
import { Button } from '../shared/ui/Button';
import { Badge } from '../shared/ui/Badge';
import { EmptyState, ErrorPanel, LoadingState } from '../shared/ui/Feedback';
import { Modal } from '../shared/ui/Modal';
import { NameEditor } from '../shared/ui/NameEditor';
import { useNotice } from '../shared/ui/NoticeProvider';

export function Component() {
  const query = useCategories();
  const client = useQueryClient();
  const notice = useNotice();
  const [selected, setSelected] = useState<Category | null>(null);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<Category | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const refresh = () => client.invalidateQueries({ queryKey: ['categories'] });
  async function open(item: Category) {
    try {
      setError(null);
      setSelected(await getCategory(item.id));
    } catch (failure) {
      setError(failure);
    }
  }
  async function toggle(item: Category) {
    setBusy(true);
    setError(null);
    try {
      await setCategoryStatus(item.id, item.version, !item.isActive);
      notice('Category status updated.');
      await refresh();
    } catch (failure) {
      setError(failure);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-heading">Categories</h1>
          <p className="mt-2 text-muted">Manage the categories used by products.</p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus size={18} aria-hidden="true" />
          New category
        </Button>
      </header>
      {error != null && (
        <div className="mb-6">
          <ErrorPanel error={error} onRetry={() => void query.refetch()} />
        </div>
      )}
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorPanel error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <div className="panel">
          {query.data.length === 0 ? (
            <EmptyState
              title="No categories yet"
              description="Create one to organise your products."
            />
          ) : (
            <ul className="divide-y divide-line">
              {query.data.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-4"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <h2 className="break-words font-semibold">{item.name}</h2>
                    <Badge tone={item.isActive ? 'success' : 'neutral'}>
                      {item.isActive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" onClick={() => void open(item)}>
                      Edit
                    </Button>
                    <Button variant="quiet" disabled={busy} onClick={() => void toggle(item)}>
                      {item.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                    <Button
                      variant="quiet"
                      onClick={() => {
                        setRemoving(item);
                        setError(null);
                      }}
                    >
                      Delete
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <Modal
        open={creating}
        title="New category"
        dismissible={!busy}
        onClose={() => setCreating(false)}
      >
        <NameEditor
          onPendingChange={setBusy}
          creating
          onCancel={() => setCreating(false)}
          onVerify={async () => {
            await refresh();
            setCreating(false);
          }}
          onSubmit={async (name) => {
            await createCategory(name);
            notice('Category created.');
            setCreating(false);
            await refresh();
          }}
        />
      </Modal>
      <Modal
        open={selected !== null}
        title="Edit category"
        dismissible={!busy}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <NameEditor
            onPendingChange={setBusy}
            key={selected.id + selected.version}
            initialName={selected.name}
            onCancel={() => setSelected(null)}
            onReload={async () => {
              setSelected(await getCategory(selected.id));
            }}
            onSubmit={async (name) => {
              await updateCategory(selected.id, selected.version, name);
              notice('Category saved.');
              setSelected(null);
              await refresh();
            }}
          />
        )}
      </Modal>
      <Modal
        open={removing !== null}
        title="Delete category?"
        onClose={() => setRemoving(null)}
        dismissible={!busy}
      >
        <p className="text-muted">
          Delete {removing?.name}? Values referenced by a product cannot be deleted.
        </p>
        {error != null && <ErrorPanel error={error} />}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" disabled={busy} onClick={() => setRemoving(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            busy={busy}
            onClick={async () => {
              if (!removing) return;
              setBusy(true);
              setError(null);
              try {
                await deleteCategory(removing.id, removing.version);
                setRemoving(null);
                notice('Category deleted.');
                await refresh();
              } catch (failure) {
                setError(failure);
              } finally {
                setBusy(false);
              }
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>
    </>
  );
}
