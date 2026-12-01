import { Button, Modal } from '@lsst-sqre/squared';
import React from 'react';
import styles from './DeleteTokenModal.module.css';

type DeleteTokenModalProps = {
  isOpen: boolean;
  tokenName: string;
  /**
   * The user the token belongs to, named beside `tokenName` when given. Pass
   * it when the reader may be deleting someone else's token — an admin
   * revoking a bot user's service token — so the confirmation says whose
   * token goes. Omit it for the reader's own tokens.
   */
  username?: string;
  onConfirm: () => void;
  onCancel: () => void;
  isDeleting: boolean;
  /**
   * Places keyboard focus once the dialog has closed (see the squared
   * `Modal`'s `onCloseAutoFocus`). Without it, focus drops to the page body.
   */
  onCloseAutoFocus?: (event: Event) => void;
};

/** What stops working when the token is deleted, and that it is permanent. */
function describeDeletion(tokenName: string, username?: string): string {
  const token = username
    ? `token ${tokenName} of ${username}`
    : `access token ${tokenName}`;
  return `Any applications using ${token} will stop working until you provide a new token. This action cannot be undone.`;
}

export default function DeleteTokenModal({
  isOpen,
  tokenName,
  username,
  onConfirm,
  onCancel,
  isDeleting,
  onCloseAutoFocus,
}: DeleteTokenModalProps) {
  const handleOpenChange = (open: boolean) => {
    if (!open && !isDeleting) {
      onCancel();
    }
  };

  const handleInteractOutside = (event: Event) => {
    if (isDeleting) {
      event.preventDefault();
    }
  };

  return (
    <Modal
      open={isOpen}
      onOpenChange={handleOpenChange}
      title="Are you sure you want to delete this token?"
      description={describeDeletion(tokenName, username)}
      size="small"
      closeButton={!isDeleting}
      onInteractOutside={handleInteractOutside}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      <div className={styles.buttons}>
        <Button
          type="button"
          variant="secondary"
          onClick={onCancel}
          disabled={isDeleting}
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="danger"
          onClick={onConfirm}
          loading={isDeleting}
          disabled={isDeleting}
        >
          Delete token
        </Button>
      </div>
    </Modal>
  );
}
