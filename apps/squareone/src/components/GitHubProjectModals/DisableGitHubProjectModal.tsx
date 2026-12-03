'use client';

import ConfirmProjectActionModal from './ConfirmProjectActionModal';

export type DisableGitHubProjectModalProps = {
  /** Whether the confirmation is showing. */
  isOpen: boolean;
  /** The project's `owner/name`, so the prompt names what is about to stop. */
  repository: string;
  /** Confirm disabling the project. */
  onConfirm: () => void;
  /** Dismiss without disabling. */
  onCancel: () => void;
  /** Whether the disable request is in flight. */
  isDisabling: boolean;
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
 * Confirmation dialog for disabling a GitHub project.
 *
 * Disabling is reversible, but not free: Gafaelfawr revokes every token it
 * has already issued for the project, so a workflow that is running when the
 * project is disabled loses its token mid-run. That is why it gets a second
 * step, while enabling a project does not.
 *
 * Presentational: it neither knows how disabling happens nor what follows it.
 * Used by the projects listing's row menu and by the project detail page.
 */
export default function DisableGitHubProjectModal({
  repository,
  isDisabling,
  ...props
}: DisableGitHubProjectModalProps) {
  return (
    <ConfirmProjectActionModal
      {...props}
      title="Are you sure you want to disable this project?"
      description={`GitHub Actions workflows in ${repository} will no longer get Gafaelfawr tokens through this project, and its outstanding tokens are revoked. You can enable the project again later.`}
      confirmLabel="Disable project"
      failureLead="Failed to disable the project."
      isPending={isDisabling}
    />
  );
}
