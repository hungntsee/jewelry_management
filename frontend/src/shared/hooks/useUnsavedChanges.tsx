import { useRef } from 'react';
import { useBeforeUnload, useBlocker } from 'react-router-dom';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

export function useUnsavedChanges(dirty: boolean) {
  const allowed = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty &&
      !allowed.current &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search),
  );
  useBeforeUnload((event) => {
    if (dirty && !allowed.current) {
      event.preventDefault();
      event.returnValue = '';
    }
  });
  return {
    allowNavigation: () => {
      allowed.current = true;
    },
    dialog: (
      <Modal
        open={blocker.state === 'blocked'}
        title="Leave without saving?"
        onClose={() => blocker.reset?.()}
      >
        <p className="text-muted">Your unsaved changes will be lost.</p>
        <div className="flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={() => blocker.reset?.()}>
            Keep editing
          </Button>
          <Button variant="danger" onClick={() => blocker.proceed?.()}>
            Leave page
          </Button>
        </div>
      </Modal>
    ),
  };
}
