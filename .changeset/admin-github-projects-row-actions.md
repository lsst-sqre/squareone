---
'squareone': minor
---

Disable, enable and delete GitHub projects from the `/admin/github-projects` listing

- Each project in the listing now ends in an actions menu, operable from the keyboard, offering **Disable** or **Enable**, whichever applies, and **Delete**.
- **Disable** and **Delete** ask for confirmation in a dialog that names the repository and says that the project's outstanding tokens are revoked (and, for a delete, that it cannot be undone). Cancelling changes nothing. A failure is shown in the dialog, which stays open so the action can be retried or cancelled.
- **Enable** takes effect at once. When Gafaelfawr refuses it, as it does with a 409 for a project whose constraints would overlap another enabled project for the same repository, its message is shown in the project's row, which stays disabled, until dismissed.
- The listing shows each change as soon as Gafaelfawr confirms it, without a reload: a disabled project gains its "Disabled" badge and the menu offers Enable, an enabled one loses it, and a deleted one leaves the list and the project count.
- The two confirmation dialogs are reusable components, `DisableGitHubProjectModal` and `DeleteGitHubProjectModal`, for the project detail page.
