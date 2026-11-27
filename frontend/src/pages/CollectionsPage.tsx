import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useCollections } from '../features/collections/hooks/useCollections';
import { createCollection } from '../features/collections/api/collectionApi';
import { Button } from '../shared/ui/Button';
import { EmptyState, ErrorPanel, LoadingState } from '../shared/ui/Feedback';
import { Modal } from '../shared/ui/Modal';
import { CollectionForm } from '../features/collections/components/CollectionForm';
import { ProductImage } from '../shared/ui/ProductImage';
import { useNotice } from '../shared/ui/NoticeProvider';

export function Component() {
  const query = useCollections();
  const client = useQueryClient();
  const notice = useNotice();
  const [creating, setCreating] = useState(false);
  const [busy, setBusy] = useState(false);
  const refresh = () => client.invalidateQueries({ queryKey: ['collections'] });
  return (
    <>
      <header className="page-header">
        <div>
          <h1 className="page-heading">Collections</h1>
          <p className="mt-2 text-muted">Group jewelry into collections.</p>
        </div>
        <Button onClick={() => setCreating(true)}>
          <Plus size={18} aria-hidden="true" />
          New collection
        </Button>
      </header>
      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorPanel error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState
          title="No collections yet"
          description="Create a collection to organise your catalog."
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {query.data.map((item) => (
            <article className="panel space-y-5" key={item.id}>
              <ProductImage url={item.imageUrl} alt={item.name} className="aspect-[16/9]" />
              <h2 className="text-xl font-semibold">{item.name}</h2>
              <Link className="btn btn-secondary" to={`/manage/collections/${item.id}`}>
                View products
              </Link>
            </article>
          ))}
        </div>
      )}
      <Modal
        open={creating}
        title="New collection"
        dismissible={!busy}
        onClose={() => setCreating(false)}
      >
        <CollectionForm
          onPendingChange={setBusy}
          onCancel={() => setCreating(false)}
          onVerify={async () => {
            await refresh();
            setCreating(false);
          }}
          onSubmit={async (name, imageUrl) => {
            await createCollection(name, imageUrl);
            notice('Collection created.');
            setCreating(false);
            await refresh();
          }}
        />
      </Modal>
    </>
  );
}
