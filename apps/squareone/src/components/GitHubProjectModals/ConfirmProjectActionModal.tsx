'use client';

import { Button, Modal, Note } from '@lsst-sqre/squared';

import styles from './GitHubProjectModals.module.css';

export type ConfirmProjectActionModalProps = {
  /** Whether the confirmation is showing. */
  isOpen: boolean;
  /** The question the dialog asks. */
  title: string;
  /** What confirming does, naming the project. */
  description: string;
  /** The confirm button's label, naming the action. */
  confirmLabel: string;
  /** The lead of a failure message, such as "Failed to delete the project." */
  failureLead: string;
  /** Confirm the action. */
  onConfirm: () => void;
  /** Dismiss without acting. */
  onCancel: () => void;
  /** Whether the action's request is in flight. */
  isPending: boolean;
  /** A failed attempt, shown inside the dialog. */
  error?: string | null;
  /** Places keyboard focus once the dialog has closed. */
  onCloseAutoFocus?: (event: Event) => void;
};

/**
 * The confirmation dialog shared by the GitHub project and template actions
 * that cannot be taken back lightly (disabling or deleting a project, which
 * revokes its tokens, and deleting a template): a question, what confirming
 * does, a failure from the last attempt, and Cancel beside a `danger` confirm
 * button.
 *
 * As in `DeleteOIDCClientModal`, the dialog cannot be dismissed (by Escape, a
 * click outside or its close button) while the request is in flight, and a
 * failure is shown in place so the admin can retry or back out.
 */
export default function ConfirmProjectActionModal({
  isOpen,
  title,
  description,
  confirmLabel,
  failureLead,
  onConfirm,
  onCancel,
  isPending,
  error = null,
  onCloseAutoFocus,
}: ConfirmProjectActionModalProps) {
  const handleOpenChange = (open: boolean) => {
    if (!open && !isPending) {
      onCancel();
    }
  };

  const handleInteractOutside = (event: Event) => {
    if (isPending) {
      event.preventDefault();
    }
  };

  return (
    <Modal
      open={isOpen}
      onOpenChange={handleOpenChange}
      title={title}
      description={description}
      size="small"
      closeButton={!isPending}
      onInteractOutside={handleInteractOutside}
      onCloseAutoFocus={onCloseAutoFocus}
    >
      {error ? (
        <div role="alert">
          <Note type="warning">
            <p>
              <strong>{failureLead}</strong> {error}
            </p>
          </Note>
        </div>
      ) : null}

      <div className={styles.buttons}>
        <Button
          type="button"
          variant="secondary"
          onClick={onCancel}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button
          type="button"
          variant="danger"
          onClick={onConfirm}
          loading={isPending}
          disabled={isPending}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
