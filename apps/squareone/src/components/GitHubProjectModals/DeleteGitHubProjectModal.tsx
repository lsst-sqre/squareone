'use client';

import ConfirmProjectActionModal from './ConfirmProjectActionModal';

export type DeleteGitHubProjectModalProps = {
  /** Whether the confirmation is showing. */
  isOpen: boolean;
  /** The project's `owner/name`, so the prompt names what is about to go. */
  repository: string;
  /** Confirm deleting the project. */
  onConfirm: () => void;
  /** Dismiss without deleting. */
  onCancel: () => void;
  /** Whether the delete request is in flight. */
  isDeleting: boolean;
  /**
   * A failed attempt, shown inside the dialog so the admin can retry or back
   * out without losing track of what they were doing.
   */
  error?: string | null;
  /**
   * Places keyboard focus once the dialog has closed (see the squared
   * `Modal`'s `onCloseAutoFocus`). Without it, focus drops to the page body.
   */
  onCloseAutoFocus?: (event: Event) => void;
};

/**
 * Confirmation dialog for deleting a GitHub project.
 *
 * Deleting revokes every token Gafaelfawr has already issued for the project,
 * as disabling does, and cannot be undone: a replacement is a new project,
 * registered again. The copy says both.
 *
 * Presentational: it neither knows how deletion happens nor what follows it.
 * Used by the projects listing's row menu and by the project detail page.
 */
export default function DeleteGitHubProjectModal({
  repository,
  isDeleting,
  ...props
}: DeleteGitHubProjectModalProps) {
  return (
    <ConfirmProjectActionModal
      {...props}
      title="Are you sure you want to delete this project?"
      description={`GitHub Actions workflows in ${repository} will no longer get Gafaelfawr tokens through this project, and its outstanding tokens are revoked. This action cannot be undone.`}
      confirmLabel="Delete project"
      failureLead="Failed to delete the project."
      isPending={isDeleting}
    />
  );
}
