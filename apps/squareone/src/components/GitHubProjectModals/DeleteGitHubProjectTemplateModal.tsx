'use client';

import ConfirmProjectActionModal from './ConfirmProjectActionModal';

export type DeleteGitHubProjectTemplateModalProps = {
  /** Whether the confirmation is showing. */
  isOpen: boolean;
  /** The template's name, so the prompt names what is about to go. */
  name: string;
  /** Confirm deleting the template. */
  onConfirm: () => void;
  /** Dismiss without deleting. */
  onCancel: () => void;
  /** Whether the delete request is in flight. */
  isDeleting: boolean;
  /**
   * A failed attempt, shown inside the dialog so the admin can retry or back
   * out without losing track of what they were doing. Gafaelfawr's refusal to
   * delete a template that projects were provisioned from lands here.
   */
  error?: string | null;
  /**
   * Places keyboard focus once the dialog has closed (see the squared
   * `Modal`'s `onCloseAutoFocus`). Without it, focus drops to the page body.
   */
  onCloseAutoFocus?: (event: Event) => void;
};

/**
 * Confirmation dialog for deleting a GitHub project template.
 *
 * Deleting a template revokes nothing (its projects are separate entries),
 * but it cannot be undone, and Gafaelfawr refuses it while any project
 * provisioned from the template exists, so such a template can only be
 * disabled. The copy says both, before the admin finds out from a refusal.
 *
 * Presentational: it neither knows how deletion happens nor what follows it.
 * Used by the templates listing's row menu and by the template detail page.
 */
export default function DeleteGitHubProjectTemplateModal({
  name,
  isDeleting,
  ...props
}: DeleteGitHubProjectTemplateModalProps) {
  return (
    <ConfirmProjectActionModal
      {...props}
      title="Are you sure you want to delete this template?"
      description={`No more GitHub projects can be provisioned from the ${name} template once it is deleted, and this action cannot be undone. Gafaelfawr refuses to delete a template while projects provisioned from it exist: disable it instead.`}
      confirmLabel="Delete template"
      failureLead="Failed to delete the template."
      isPending={isDeleting}
    />
  );
}
