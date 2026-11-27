import { useState } from 'react';
import { Plus } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useMaterials } from '../features/materials/hooks/useMaterials';
import {
  createMaterial,
  deleteMaterial,
  getMaterial,
  setMaterialStatus,
  updateMaterial,
} from '../features/materials/api/materialApi';
import type { Material } from '../features/materials/types/material';
import { Button } from '../shared/ui/Button';
import { Badge } from '../shared/ui/Badge';
import { EmptyState, ErrorPanel, LoadingState } from '../shared/ui/Feedback';
import { Modal } from '../shared/ui/Modal';
import { NameEditor } from '../shared/ui/NameEditor';
import { useNotice } from '../shared/ui/NoticeProvider';

export function Component() {
  const query = useMaterials();
  const client = useQueryClient();
  const notice = useNotice();
  const [selected, setSelected] = useState<Material | null>(null);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<Material | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const refresh = () => client.invalidateQueries({ queryKey: ['materials'] });
  async function open(item: Material) {
    try {
      setError(null);
      setSelected(await getMaterial(item.id));
    } catch (failure) {
      setError(failure);
    }
  }
  async function toggle(item: Material) {
    setBusy(true);
    setError(null);
    try {
      await setMaterialStatus(item.id, item.version, !item.isActive);
      notice('Material status updated.');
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
          <h1 className="page-heading">Materials</h1>
          <p className="mt-2 text-muted">Manage the materials used by products.</p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus size={18} aria-hidden="true" />
          New material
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
              title="No materials yet"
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
        title="New material"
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
            await createMaterial(name);
            notice('Material created.');
            setCreating(false);
            await refresh();
          }}
        />
      </Modal>
      <Modal
        open={selected !== null}
        title="Edit material"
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
              setSelected(await getMaterial(selected.id));
            }}
            onSubmit={async (name) => {
              await updateMaterial(selected.id, selected.version, name);
              notice('Material saved.');
              setSelected(null);
              await refresh();
            }}
          />
        )}
      </Modal>
      <Modal
        open={removing !== null}
        title="Delete material?"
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
                await deleteMaterial(removing.id, removing.version);
                setRemoving(null);
                notice('Material deleted.');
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
